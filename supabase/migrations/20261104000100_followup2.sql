-- Follow-up 2: menu categories, shelf life and soft delete; listing cooked_at / consume_by,
-- editing and removal; canteen offer and pickup history; admin sales; in-app notifications;
-- statistical predictions (stat-v2); removal of the AI quota table.
--
-- New stable error codes: MENU_HAS_ACTIVE_LISTING, CATEGORY_NAME_INVALID, CATEGORY_EXISTS,
-- CATEGORY_LIMIT, CATEGORY_IN_USE, CATEGORY_DEFAULT_LOCKED, CATEGORY_NOT_FOUND.
-- New INVALID_INPUT hints: COOKED_AT_RANGE, CONSUME_BY_RANGE, DEADLINE_AFTER_CONSUME_BY,
-- QUANTITY_BELOW_COMMITTED.

-- ===========================================================================
-- 1. AI removal: the quota table and its function go away.
-- ===========================================================================
drop function if exists public.consume_ai_quota(uuid, text, integer);
drop table if exists public.ai_usage;

-- ===========================================================================
-- 2. Menu categories
-- ===========================================================================
create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  canteen_id uuid not null references public.canteens (id) on delete cascade,
  name text not null check (
    char_length(name) between 2 and 24
    and name = btrim(name)
    and name !~ E'[[:cntrl:]​-‏‪-‮⁦-⁩﻿]'
  ),
  -- Defaults carry a slug; the app shows them through i18n keys (menu.categories.<slug>).
  slug text check (slug in ('nasi', 'mie', 'sayur', 'minuman', 'camilan')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  constraint menu_categories_default_slug check (is_default = (slug is not null)),
  constraint menu_categories_id_canteen_key unique (id, canteen_id)
);
create unique index menu_categories_canteen_name_key on public.menu_categories (canteen_id, lower(name));
create unique index menu_categories_canteen_slug_key on public.menu_categories (canteen_id, slug)
  where slug is not null;

alter table public.menu_categories enable row level security;
revoke all on public.menu_categories from anon, authenticated;
grant select on public.menu_categories to authenticated;

-- Staff read their own; everyone signed in reads the categories of active canteens; admins all.
-- Writes go only through add_menu_category / delete_menu_category.
create policy menu_categories_select on public.menu_categories
  for select to authenticated
  using (
    canteen_id = (select private.current_canteen_id())
    or exists (select 1 from public.canteens c where c.id = menu_categories.canteen_id and c.is_active)
    or (select private.is_admin())
  );

create function private.seed_default_categories(p_canteen uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.menu_categories (canteen_id, name, slug, is_default)
  select p_canteen, d.name, d.slug, true
  from (values ('Nasi', 'nasi', 1), ('Mie', 'mie', 2), ('Sayur', 'sayur', 3),
               ('Minuman', 'minuman', 4), ('Camilan', 'camilan', 5)) as d (name, slug, ord)
  order by d.ord
  on conflict do nothing;
$$;
revoke all on function private.seed_default_categories(uuid) from public;

create function private.on_canteen_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.seed_default_categories(new.id);
  return new;
end;
$$;
revoke all on function private.on_canteen_created() from public;

create trigger canteens_seed_categories
  after insert on public.canteens
  for each row execute function private.on_canteen_created();

select private.seed_default_categories(c.id) from public.canteens c;

-- ===========================================================================
-- 3. Menu items: category FK, shelf life, soft delete
-- ===========================================================================
alter table public.menu_items
  add column category_id uuid,
  add column shelf_life_hours integer not null default 4
    constraint menu_items_shelf_life_range check (shelf_life_hours between 1 and 24),
  add column deleted_at timestamptz;

-- NO ACTION (not RESTRICT) so deleting a whole canteen cascades cleanly in one statement.
alter table public.menu_items
  add constraint menu_items_category_fkey foreign key (category_id, canteen_id)
  references public.menu_categories (id, canteen_id);
create index menu_items_category_id_idx on public.menu_items (category_id);

-- Keeps category_id and the category text in step. Writers may send only the text (seed,
-- older clients): it is matched by name in the item's canteen, falling back to Camilan.
create function private.sync_menu_category()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if new.category_id is null
     or (tg_op = 'UPDATE' and new.category_id is not distinct from old.category_id
         and new.category is distinct from old.category) then
    select mc.id into new.category_id
    from public.menu_categories mc
    where mc.canteen_id = new.canteen_id and lower(mc.name) = lower(btrim(coalesce(new.category, '')));
    if new.category_id is null then
      select mc.id into new.category_id
      from public.menu_categories mc
      where mc.canteen_id = new.canteen_id and mc.slug = 'camilan';
    end if;
  end if;
  select mc.name into v_name
  from public.menu_categories mc
  where mc.id = new.category_id and mc.canteen_id = new.canteen_id;
  if v_name is null then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;
  new.category := v_name;
  return new;
end;
$$;
revoke all on function private.sync_menu_category() from public;

create trigger menu_items_sync_category
  before insert or update of category_id, category on public.menu_items
  for each row execute function private.sync_menu_category();

-- Map existing items (the trigger resolves the text, falling back to Camilan).
-- Always set (by the trigger above). A CHECK rather than NOT NULL keeps the column optional for
-- writers that send only the category text (seed, demo SQL), since the trigger fills it first.
update public.menu_items set category_id = null where category_id is null;
alter table public.menu_items add constraint menu_items_category_required check (category_id is not null);

-- Staff write these columns directly (RLS + column grants). deleted_at only via delete_menu_item.
grant insert (category_id, shelf_life_hours) on public.menu_items to authenticated;
grant update (category_id, shelf_life_hours) on public.menu_items to authenticated;

-- Deleted items are frozen and invisible to students.
drop policy menu_items_update_own on public.menu_items;
create policy menu_items_update_own on public.menu_items
  for update to authenticated
  using (canteen_id = (select private.current_canteen_id()) and deleted_at is null)
  with check (canteen_id = (select private.current_canteen_id()) and deleted_at is null);

drop policy menu_items_select on public.menu_items;
create policy menu_items_select on public.menu_items
  for select to authenticated
  using (
    (is_active and deleted_at is null and exists (
      select 1 from public.canteens c where c.id = menu_items.canteen_id and c.is_active))
    or canteen_id = (select private.current_canteen_id())
    or (select private.is_admin())
  );

-- ===========================================================================
-- 4. Listings: cooked_at, consume_by, cancelled_at
-- ===========================================================================
alter table public.listings
  add column cooked_at timestamptz,
  add column consume_by timestamptz,
  add column cancelled_at timestamptz;

update public.listings set cooked_at = created_at, consume_by = pickup_deadline
where cooked_at is null or consume_by is null;

-- Direct inserts (seed, demo scripts) that omit the new columns get the same backfill rule.
create function private.listing_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.cooked_at := coalesce(new.cooked_at, new.created_at, now());
  new.consume_by := coalesce(new.consume_by, new.pickup_deadline);
  return new;
end;
$$;
revoke all on function private.listing_defaults() from public;

create trigger listings_defaults
  before insert on public.listings
  for each row execute function private.listing_defaults();

-- Always set (the trigger fills them); CHECKs instead of NOT NULL for the same reason as above.
alter table public.listings
  add constraint listings_times_required check (cooked_at is not null and consume_by is not null),
  add constraint listings_deadline_le_consume_by check (pickup_deadline <= consume_by),
  add constraint listings_consume_after_cooked check (consume_by >= cooked_at);

-- ===========================================================================
-- 5. Orders: reminder flag and the time of the last status change (for pickup history)
-- ===========================================================================
alter table public.orders
  add column reminder_sent_at timestamptz,
  add column status_changed_at timestamptz;

update public.orders o
set status_changed_at = case
  when o.status = 'picked_up' then o.picked_up_at
  when o.status = 'expired' then (select l.pickup_deadline from public.listings l where l.id = o.listing_id)
  when o.status = 'cancelled' then o.created_at
  else null end
where o.status <> 'reserved';

create function private.stamp_order_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.stamp_order_status() from public;

create trigger orders_stamp_status
  before update of status on public.orders
  for each row execute function private.stamp_order_status();

create index orders_status_changed_idx on public.orders (status_changed_at desc);

grant select (reminder_sent_at, status_changed_at) on public.orders to authenticated;

-- ===========================================================================
-- 6. Predictions: stat-v2
-- ===========================================================================
alter table public.predictions
  add column method text check (method in ('mean_last4', 'weighted', 'ses', 'mean_all')),
  add column backtest_mae numeric(10, 2) check (backtest_mae is null or backtest_mae >= 0);
alter table public.predictions drop constraint predictions_model_version_known;
alter table public.predictions add constraint predictions_model_version_known
  check (model_version in ('baseline-v1', 'stat-v2'));

-- ===========================================================================
-- 7. Notifications (in-app inbox). Rows hold a type and params, never rendered text,
--    so the app renders them in the reader's current language.
-- ===========================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in (
    'order_cancelled_by_canteen', 'listing_changed', 'canteen_deactivated', 'order_expired',
    'pickup_confirmed', 'pickup_reminder', 'new_reservation', 'order_cancelled_by_student'
  )),
  params jsonb not null default '{}'::jsonb check (pg_column_size(params) <= 2048),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_created_idx on public.notifications (created_at);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.notifications;

create function private.notify(p_user uuid, p_type text, p_params jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, params)
  select p_user, p_type, coalesce(p_params, '{}'::jsonb)
  where p_user is not null;
$$;
revoke all on function private.notify(uuid, text, jsonb) from public;

-- The canteen's one login account (null when it has none).
create function private.canteen_account(p_canteen uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profiles p where p.canteen_id = p_canteen and p.role = 'canteen' limit 1;
$$;
revoke all on function private.canteen_account(uuid) from public;

-- Order events. Who cancelled is passed by the canteen paths through the transaction-local
-- setting app.cancel_reason; without it a cancellation is the student's own.
create function private.notify_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing record;
  v_params jsonb;
  v_reason text := coalesce(nullif(current_setting('app.cancel_reason', true), ''), 'student');
begin
  select l.id, l.title, l.canteen_id, l.pickup_deadline, c.name as canteen_name
  into v_listing
  from public.listings l join public.canteens c on c.id = l.canteen_id
  where l.id = new.listing_id;

  v_params := jsonb_build_object(
    'order_id', new.id, 'listing_id', new.listing_id, 'title', v_listing.title,
    'canteen', v_listing.canteen_name, 'quantity', new.quantity);

  if tg_op = 'INSERT' then
    if new.status = 'reserved' then
      perform private.notify(private.canteen_account(v_listing.canteen_id), 'new_reservation', v_params);
    end if;
    return new;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'picked_up' then
    perform private.notify(new.student_id, 'pickup_confirmed', v_params);
  elsif new.status = 'expired' then
    perform private.notify(new.student_id, 'order_expired', v_params);
  elsif new.status = 'cancelled' then
    if v_reason = 'canteen_deactivated' then
      perform private.notify(new.student_id, 'canteen_deactivated', v_params);
    elsif v_reason = 'canteen' then
      perform private.notify(new.student_id, 'order_cancelled_by_canteen', v_params);
    else
      perform private.notify(private.canteen_account(v_listing.canteen_id),
        'order_cancelled_by_student', v_params);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.notify_order_event() from public;

create trigger orders_notify_insert
  after insert on public.orders
  for each row execute function private.notify_order_event();

create trigger orders_notify_status
  after update of status on public.orders
  for each row execute function private.notify_order_event();

-- Pickup reminder: once per order, 15 minutes before the deadline. Run by pg_cron every 5 minutes.
create function private.send_pickup_reminders()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  with due as (
    update public.orders o
    set reminder_sent_at = now()
    from public.listings l
    where l.id = o.listing_id
      and o.status = 'reserved'
      and o.reminder_sent_at is null
      and l.pickup_deadline > now()
      and l.pickup_deadline <= now() + interval '15 minutes'
    returning o.id, o.student_id, o.listing_id, o.quantity, l.title, l.pickup_deadline, l.canteen_id
  ), sent as (
    insert into public.notifications (user_id, type, params)
    select d.student_id, 'pickup_reminder', jsonb_build_object(
      'order_id', d.id, 'listing_id', d.listing_id, 'title', d.title, 'canteen', c.name,
      'quantity', d.quantity, 'pickup_deadline', d.pickup_deadline)
    from due d join public.canteens c on c.id = d.canteen_id
    returning 1
  )
  select count(*)::integer into v_count from sent;
  return v_count;
end;
$$;
revoke all on function private.send_pickup_reminders() from public, anon, authenticated;

create function private.cleanup_notifications()
returns integer
language sql
set search_path = ''
as $$
  with gone as (
    delete from public.notifications where created_at < now() - interval '30 days' returning 1
  )
  select count(*)::integer from gone;
$$;
revoke all on function private.cleanup_notifications() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname in ('pickup-reminders', 'notifications-cleanup');
select cron.schedule('pickup-reminders', '*/5 * * * *', 'select private.send_pickup_reminders();');
select cron.schedule('notifications-cleanup', '17 20 * * *', 'select private.cleanup_notifications();');

-- Notification RPCs (SECURITY INVOKER: RLS scopes everything to the caller).
create function public.list_notifications(p_limit integer default 20, p_before timestamptz default null)
returns table (id uuid, type text, params jsonb, created_at timestamptz, read_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select n.id, n.type, n.params, n.created_at, n.read_at
  from public.notifications n
  where n.user_id = (select auth.uid())
    and (p_before is null or n.created_at < p_before)
  order by n.created_at desc, n.id desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

create function public.unread_notification_count()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer from public.notifications n
  where n.user_id = (select auth.uid()) and n.read_at is null;
$$;

create function public.mark_notifications_read(p_ids uuid[])
returns integer
language sql
security invoker
set search_path = ''
as $$
  with done as (
    update public.notifications n set read_at = now()
    where n.user_id = (select auth.uid()) and n.read_at is null
      and n.id = any ((coalesce(p_ids, '{}'::uuid[]))[1:100])
    returning 1
  )
  select count(*)::integer from done;
$$;

create function public.mark_all_notifications_read()
returns integer
language sql
security invoker
set search_path = ''
as $$
  with done as (
    update public.notifications n set read_at = now()
    where n.user_id = (select auth.uid()) and n.read_at is null
    returning 1
  )
  select count(*)::integer from done;
$$;

-- ===========================================================================
-- 8. Menu RPCs: soft delete, categories
-- ===========================================================================
create function public.delete_menu_item(p_menu_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_canteen uuid := private.current_canteen_id();
  v_item record;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select m.id, m.canteen_id, m.deleted_at into v_item
  from public.menu_items m where m.id = p_menu_item_id for update;
  if not found or v_item.canteen_id <> v_canteen then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_item.deleted_at is not null then
    return;
  end if;
  if exists (
    select 1 from public.listings l
    where l.menu_item_id = p_menu_item_id and l.status = 'active' and l.pickup_deadline > now()
  ) then
    raise exception 'MENU_HAS_ACTIVE_LISTING';
  end if;
  -- Listings, orders and logs keep their rows; the item just leaves every list.
  update public.menu_items set deleted_at = now(), is_active = false where id = p_menu_item_id;
end;
$$;

create function public.canteen_categories()
returns table (id uuid, name text, slug text, is_default boolean, menu_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_canteen uuid := private.current_canteen_id();
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select mc.id, mc.name, mc.slug, mc.is_default,
    (select count(*)::integer from public.menu_items m
      where m.category_id = mc.id and m.deleted_at is null)
  from public.menu_categories mc
  where mc.canteen_id = v_canteen
  order by mc.is_default desc, mc.created_at, mc.name;
end;
$$;

create function public.add_menu_category(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_custom constant integer := 12;
  v_canteen uuid := private.current_canteen_id();
  v_name text := private.clean_listing_text(p_name, false);
  v_id uuid;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_name is null or char_length(v_name) not between 2 and 24 then
    raise exception 'CATEGORY_NAME_INVALID';
  end if;
  perform 1 from public.canteens c where c.id = v_canteen for update;
  if exists (select 1 from public.menu_categories mc
             where mc.canteen_id = v_canteen and lower(mc.name) = lower(v_name)) then
    raise exception 'CATEGORY_EXISTS';
  end if;
  if (select count(*) from public.menu_categories mc
      where mc.canteen_id = v_canteen and not mc.is_default) >= c_max_custom then
    raise exception 'CATEGORY_LIMIT';
  end if;
  insert into public.menu_categories (canteen_id, name) values (v_canteen, v_name)
  returning id into v_id;
  return v_id;
exception
  when check_violation then
    raise exception 'CATEGORY_NAME_INVALID';
  when unique_violation then
    raise exception 'CATEGORY_EXISTS';
end;
$$;

create function public.delete_menu_category(p_category_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_canteen uuid := private.current_canteen_id();
  v_cat record;
  v_fallback uuid;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select mc.id, mc.canteen_id, mc.is_default into v_cat
  from public.menu_categories mc where mc.id = p_category_id for update;
  if not found or v_cat.canteen_id <> v_canteen then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;
  if v_cat.is_default then
    raise exception 'CATEGORY_DEFAULT_LOCKED';
  end if;
  if exists (select 1 from public.menu_items m where m.category_id = p_category_id and m.deleted_at is null) then
    raise exception 'CATEGORY_IN_USE';
  end if;
  -- Soft-deleted items still point at it: move them to Camilan before the row goes.
  select mc.id into v_fallback from public.menu_categories mc
  where mc.canteen_id = v_canteen and mc.slug = 'camilan';
  update public.menu_items set category_id = v_fallback where category_id = p_category_id;
  delete from public.menu_categories where id = p_category_id;
end;
$$;

-- ===========================================================================
-- 9. Listings RPCs
-- ===========================================================================
drop function public.create_listing(uuid, integer, integer, timestamptz, text, text);

create function public.create_listing(
  p_menu_item_id uuid,
  p_quantity integer,
  p_discount_price integer,
  p_pickup_deadline timestamptz,
  p_title text default null,
  p_description text default null,
  p_cooked_at timestamptz default null,
  p_consume_by timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_min_deadline constant interval := interval '10 minutes';
  c_max_deadline constant interval := interval '24 hours';
  c_max_active_listings constant integer := 50;
  v_canteen uuid := private.current_canteen_id();
  v_item record;
  v_title text;
  v_description text;
  v_photo text;
  v_cooked timestamptz;
  v_consume timestamptz;
  v_id uuid;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;

  select m.id, m.canteen_id, m.name, m.normal_price, m.is_active, m.photo_path, m.description,
         m.shelf_life_hours, m.deleted_at
  into v_item
  from public.menu_items m where m.id = p_menu_item_id;
  if not found or v_item.canteen_id <> v_canteen then
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_item.is_active or v_item.deleted_at is not null then
    raise exception 'INVALID_INPUT' using hint = 'MENU_ITEM_INACTIVE';
  end if;

  if p_quantity is null or p_quantity <= 0 or p_quantity > 10000 then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_discount_price is null or p_discount_price < 0 or p_discount_price >= v_item.normal_price then
    raise exception 'INVALID_PRICE';
  end if;

  v_cooked := coalesce(p_cooked_at, now());
  if v_cooked > now() + interval '5 minutes' or v_cooked < now() - interval '24 hours' then
    raise exception 'INVALID_INPUT' using hint = 'COOKED_AT_RANGE';
  end if;
  v_consume := coalesce(p_consume_by, v_cooked + make_interval(hours => v_item.shelf_life_hours));
  if v_consume < v_cooked + interval '1 hour' or v_consume > v_cooked + interval '24 hours' then
    raise exception 'INVALID_INPUT' using hint = 'CONSUME_BY_RANGE';
  end if;

  if p_pickup_deadline is null or p_pickup_deadline <= now() then
    raise exception 'DEADLINE_PASSED';
  end if;
  if p_pickup_deadline > v_consume then
    raise exception 'INVALID_INPUT' using hint = 'DEADLINE_AFTER_CONSUME_BY';
  end if;
  if p_pickup_deadline < now() + c_min_deadline then
    raise exception 'INVALID_INPUT' using hint = 'DEADLINE_TOO_SOON';
  end if;
  if p_pickup_deadline > now() + c_max_deadline then
    raise exception 'INVALID_INPUT' using hint = 'DEADLINE_TOO_FAR';
  end if;

  v_title := private.clean_listing_text(coalesce(nullif(btrim(p_title), ''), v_item.name), false);
  if v_title = '' then
    v_title := v_item.name;
  end if;
  v_description := private.clean_listing_text(coalesce(p_description, v_item.description), true);
  if char_length(v_title) > 120 or char_length(v_description) > 1000 then
    raise exception 'INVALID_INPUT' using hint = 'TEXT_TOO_LONG';
  end if;

  v_photo := v_item.photo_path;
  if v_photo is not null and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'listing-photos' and o.name = v_photo
      and (storage.foldername(o.name))[1] = v_canteen::text
  ) then
    raise exception 'INVALID_INPUT' using hint = 'PHOTO_MISSING';
  end if;

  perform 1 from public.canteens c where c.id = v_canteen for update;
  if (select count(*) from public.listings l
      where l.canteen_id = v_canteen and l.status = 'active' and l.pickup_deadline > now())
     >= c_max_active_listings then
    raise exception 'LIMIT_REACHED' using hint = 'ACTIVE_LISTINGS';
  end if;

  insert into public.listings (
    menu_item_id, canteen_id, title, description, photo_path,
    quantity_total, quantity_available, discount_price, pickup_deadline, status,
    cooked_at, consume_by
  ) values (
    v_item.id, v_canteen, v_title, v_description, v_photo,
    p_quantity, p_quantity, p_discount_price, p_pickup_deadline, 'active',
    v_cooked, v_consume
  )
  returning id into v_id;
  return v_id;
exception
  when check_violation then
    raise exception 'INVALID_INPUT';
end;
$$;

-- update_listing: price, portions (never below reserved + picked up), pickup deadline,
-- cooked_at / consume_by. Students holding a reservation are told about price or time changes.
create function public.update_listing(
  p_listing_id uuid,
  p_discount_price integer,
  p_quantity_total integer,
  p_pickup_deadline timestamptz,
  p_cooked_at timestamptz,
  p_consume_by timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_deadline constant interval := interval '24 hours';
  v_canteen uuid := private.current_canteen_id();
  v_listing record;
  v_committed integer;
  v_changed boolean;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select l.id, l.canteen_id, l.status, l.pickup_deadline, l.consume_by, l.cooked_at,
         l.discount_price, l.quantity_total, l.quantity_available, l.title, m.normal_price,
         c.name as canteen_name
  into v_listing
  from public.listings l
  join public.menu_items m on m.id = l.menu_item_id
  join public.canteens c on c.id = l.canteen_id
  where l.id = p_listing_id
  for update of l;
  if not found or v_listing.canteen_id <> v_canteen then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_listing.status <> 'active' or v_listing.pickup_deadline <= now() then
    raise exception 'LISTING_CLOSED';
  end if;

  if p_discount_price is null or p_discount_price < 0 or p_discount_price >= v_listing.normal_price then
    raise exception 'INVALID_PRICE';
  end if;
  v_committed := v_listing.quantity_total - v_listing.quantity_available;
  if p_quantity_total is null or p_quantity_total <= 0 or p_quantity_total > 10000 then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_quantity_total < v_committed then
    raise exception 'INVALID_QUANTITY' using hint = 'QUANTITY_BELOW_COMMITTED';
  end if;
  if p_cooked_at is null or p_cooked_at > now() + interval '5 minutes'
     or p_cooked_at < now() - interval '48 hours' then
    raise exception 'INVALID_INPUT' using hint = 'COOKED_AT_RANGE';
  end if;
  if p_consume_by is null or p_consume_by < p_cooked_at + interval '1 hour'
     or p_consume_by > p_cooked_at + interval '24 hours' then
    raise exception 'INVALID_INPUT' using hint = 'CONSUME_BY_RANGE';
  end if;
  if p_pickup_deadline is null or p_pickup_deadline <= now() then
    raise exception 'DEADLINE_PASSED';
  end if;
  if p_pickup_deadline > p_consume_by then
    raise exception 'INVALID_INPUT' using hint = 'DEADLINE_AFTER_CONSUME_BY';
  end if;
  if p_pickup_deadline > now() + c_max_deadline then
    raise exception 'INVALID_INPUT' using hint = 'DEADLINE_TOO_FAR';
  end if;

  v_changed := p_discount_price <> v_listing.discount_price
    or p_pickup_deadline <> v_listing.pickup_deadline
    or p_consume_by <> v_listing.consume_by;

  update public.listings
  set discount_price = p_discount_price,
      quantity_total = p_quantity_total,
      quantity_available = p_quantity_total - v_committed,
      pickup_deadline = p_pickup_deadline,
      cooked_at = p_cooked_at,
      consume_by = p_consume_by
  where id = p_listing_id;

  -- A later deadline earns a fresh reminder.
  if p_pickup_deadline > v_listing.pickup_deadline then
    update public.orders set reminder_sent_at = null
    where listing_id = p_listing_id and status = 'reserved';
  end if;

  if v_changed then
    insert into public.notifications (user_id, type, params)
    select o.student_id, 'listing_changed', jsonb_build_object(
      'order_id', o.id, 'listing_id', p_listing_id, 'title', v_listing.title,
      'canteen', v_listing.canteen_name, 'quantity', o.quantity,
      'pickup_deadline', p_pickup_deadline, 'consume_by', p_consume_by,
      'price', p_discount_price)
    from public.orders o
    where o.listing_id = p_listing_id and o.status = 'reserved';
  end if;
exception
  when check_violation then
    raise exception 'INVALID_INPUT';
end;
$$;

-- remove_listing: 'deleted' when it never had an order (hard delete), otherwise 'cancelled':
-- closed with cancelled_at, its reserved orders cancelled (students notified), picked-up orders
-- and history kept. Stock is not restored (the offer is gone).
create function public.remove_listing(p_listing_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_canteen uuid := private.current_canteen_id();
  v_listing record;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select l.id, l.canteen_id, l.status, l.pickup_deadline into v_listing
  from public.listings l where l.id = p_listing_id for update;
  if not found or v_listing.canteen_id <> v_canteen then
    raise exception 'NOT_ALLOWED';
  end if;

  if not exists (select 1 from public.orders o where o.listing_id = p_listing_id) then
    delete from public.listings where id = p_listing_id;
    return 'deleted';
  end if;

  if v_listing.status <> 'active' or v_listing.pickup_deadline <= now() then
    raise exception 'LISTING_CLOSED';
  end if;

  perform set_config('app.cancel_reason', 'canteen', true);
  update public.orders set status = 'cancelled'
  where listing_id = p_listing_id and status = 'reserved';
  perform set_config('app.cancel_reason', '', true);

  update public.listings set status = 'closed', cancelled_at = now() where id = p_listing_id;
  return 'cancelled';
end;
$$;

-- canteen_list_listings: 'active' (open, not past the deadline; sold out included) or
-- 'history' (everything else), with per-listing counts.
create function public.canteen_list_listings(p_filter text default 'active')
returns table (
  id uuid,
  menu_item_id uuid,
  title text,
  photo_path text,
  category text,
  normal_price integer,
  discount_price integer,
  quantity_total integer,
  quantity_available integer,
  reserved_portions integer,
  picked_portions integer,
  reserved_orders integer,
  total_orders integer,
  pickup_deadline timestamptz,
  cooked_at timestamptz,
  consume_by timestamptz,
  status public.listing_status,
  display_status text,
  cancelled_at timestamptz,
  created_at timestamptz,
  is_simulated boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_canteen uuid := private.current_canteen_id();
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if coalesce(p_filter, '') not in ('active', 'history') then
    raise exception 'INVALID_INPUT';
  end if;
  return query
  with base as (
    select l.*, m.normal_price as menu_price, m.category as menu_category,
      (l.status = 'active' and l.pickup_deadline > now()) as is_open
    from public.listings l
    join public.menu_items m on m.id = l.menu_item_id
    where l.canteen_id = v_canteen
  )
  select b.id, b.menu_item_id, b.title, b.photo_path, b.menu_category, b.menu_price,
    b.discount_price, b.quantity_total, b.quantity_available,
    coalesce((select sum(o.quantity) from public.orders o
              where o.listing_id = b.id and o.status = 'reserved'), 0)::integer,
    coalesce((select sum(o.quantity) from public.orders o
              where o.listing_id = b.id and o.status = 'picked_up'), 0)::integer,
    (select count(*) from public.orders o where o.listing_id = b.id and o.status = 'reserved')::integer,
    (select count(*) from public.orders o where o.listing_id = b.id)::integer,
    b.pickup_deadline, b.cooked_at, b.consume_by, b.status,
    case
      when b.cancelled_at is not null then 'cancelled'
      when b.is_open and b.quantity_available = 0 then 'sold_out'
      when b.is_open then 'active'
      when b.status = 'closed' then 'closed'
      else 'expired'
    end,
    b.cancelled_at, b.created_at, b.is_simulated
  from base b
  where (p_filter = 'active') = b.is_open
  order by
    case when p_filter = 'active' then b.pickup_deadline end asc,
    b.created_at desc
  limit 100;
end;
$$;

-- canteen_pickup_history: finished orders of the caller's canteen, newest first, keyset paged.
create function public.canteen_pickup_history(
  p_since timestamptz,
  p_limit integer default 20,
  p_before timestamptz default null
)
returns table (
  order_id uuid,
  happened_at timestamptz,
  pickup_code text,
  menu_name text,
  quantity integer,
  amount integer,
  status public.order_status
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_canteen uuid := private.current_canteen_id();
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select o.id, o.status_changed_at, o.pickup_code, l.title, o.quantity,
    o.quantity * o.unit_discount_price, o.status
  from public.orders o
  join public.listings l on l.id = o.listing_id
  where l.canteen_id = v_canteen
    and o.status in ('picked_up', 'cancelled', 'expired')
    and o.status_changed_at is not null
    and o.status_changed_at >= coalesce(p_since, now() - interval '7 days')
    and (p_before is null or o.status_changed_at < p_before)
  order by o.status_changed_at desc, o.id desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
end;
$$;

-- ===========================================================================
-- 10. Admin: sales per canteen and top menus (picked-up orders only, price snapshots)
-- ===========================================================================
create function public.admin_canteen_sales(p_canteen_id uuid default null, p_period text default '30d')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz;
  v_result jsonb;
begin
  perform private.require_admin();
  v_since := case coalesce(p_period, '30d')
    when '7d' then now() - interval '7 days'
    when '30d' then now() - interval '30 days'
    when 'all' then '-infinity'::timestamptz
    else null
  end;
  if v_since is null then
    raise exception 'VALIDATION_ERROR';
  end if;
  if p_canteen_id is not null and not exists (select 1 from public.canteens c where c.id = p_canteen_id) then
    raise exception 'CANTEEN_NOT_FOUND';
  end if;

  with picked as (
    select o.quantity, o.quantity::bigint * o.unit_discount_price as revenue,
           l.canteen_id, l.menu_item_id
    from public.orders o join public.listings l on l.id = o.listing_id
    where o.status = 'picked_up' and o.picked_up_at >= v_since
  ), per_canteen as (
    select c.id, c.name, c.is_active,
      coalesce(sum(p.revenue), 0)::bigint as revenue,
      coalesce(sum(p.quantity), 0)::integer as portions,
      count(p.quantity)::integer as orders
    from public.canteens c left join picked p on p.canteen_id = c.id
    group by c.id, c.name, c.is_active
  ), scoped as (
    select * from picked where p_canteen_id is null or canteen_id = p_canteen_id
  ), per_menu as (
    select s.menu_item_id, m.name, c.name as canteen_name,
      sum(s.quantity)::integer as portions, sum(s.revenue)::bigint as revenue
    from scoped s
    join public.menu_items m on m.id = s.menu_item_id
    join public.canteens c on c.id = s.canteen_id
    group by s.menu_item_id, m.name, c.name
  ), totals as (
    select coalesce(sum(portions), 0) as portions from per_menu
  )
  select jsonb_build_object(
    'canteens', coalesce((select jsonb_agg(jsonb_build_object(
        'canteen_id', pc.id, 'name', pc.name, 'is_active', pc.is_active,
        'revenue', pc.revenue, 'portions', pc.portions, 'orders', pc.orders)
        order by pc.revenue desc, pc.name) from per_canteen pc), '[]'::jsonb),
    'top_menus', coalesce((select jsonb_agg(jsonb_build_object(
        'menu_item_id', t.menu_item_id, 'name', t.name, 'canteen', t.canteen_name,
        'portions', t.portions, 'revenue', t.revenue,
        'share', case when tot.portions > 0 then round(t.portions::numeric / tot.portions, 4) else 0 end)
        order by t.portions desc, t.revenue desc, t.name)
      from (select * from per_menu order by portions desc, revenue desc, name limit 10) t, totals tot),
      '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- ===========================================================================
-- 11. Admin deactivation: same body as before, but cancellations notify as "canteen deactivated".
-- ===========================================================================
create or replace function public.admin_deactivate_canteen(p_canteen_id uuid)
returns table (closed_listings integer, cancelled_orders integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_was_active boolean;
  v_cancelled integer := 0;
  v_closed integer := 0;
begin
  perform private.require_admin();
  select c.is_active into v_was_active from public.canteens c where c.id = p_canteen_id for update;
  if not found then
    raise exception 'CANTEEN_NOT_FOUND';
  end if;

  perform 1 from public.listings l where l.canteen_id = p_canteen_id for update;
  update public.canteens set is_active = false where id = p_canteen_id;

  perform set_config('app.cancel_reason', 'canteen_deactivated', true);
  with cancelled as (
    update public.orders o
    set status = 'cancelled'
    from public.listings l
    where l.id = o.listing_id and l.canteen_id = p_canteen_id
      and o.status = 'reserved' and l.pickup_deadline > now()
    returning o.listing_id, o.quantity
  ), per_listing as (
    select listing_id, sum(quantity)::integer as qty, count(*)::integer as n
    from cancelled group by listing_id
  ), restocked as (
    update public.listings l
    set quantity_available = l.quantity_available + p.qty
    from per_listing p
    where l.id = p.listing_id
    returning p.n
  )
  select coalesce(sum(n), 0)::integer into v_cancelled from restocked;
  perform set_config('app.cancel_reason', '', true);

  with closed as (
    update public.listings l
    set status = 'closed'
    where l.canteen_id = p_canteen_id and l.status = 'active' and l.pickup_deadline > now()
    returning 1
  )
  select count(*)::integer into v_closed from closed;

  if v_was_active then
    perform private.write_audit('canteen_deactivated', p_canteen_id, jsonb_build_object(
      'closed_listings', v_closed, 'cancelled_orders', v_cancelled));
  end if;
  return query select v_closed, v_cancelled;
end;
$$;

-- get_my_orders: + listing id, consume_by and canteen location for the ticket.
drop function public.get_my_orders();
create function public.get_my_orders()
returns table (
  id uuid,
  listing_id uuid,
  listing_title text,
  canteen_name text,
  pickup_deadline timestamptz,
  consume_by timestamptz,
  quantity integer,
  unit_normal_price integer,
  unit_discount_price integer,
  pickup_code text,
  status public.order_status,
  created_at timestamptz,
  picked_up_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.listing_id, l.title, c.name, l.pickup_deadline, l.consume_by, o.quantity,
         o.unit_normal_price, o.unit_discount_price, o.pickup_code,
         case when o.status = 'reserved' and l.pickup_deadline <= now()
              then 'expired'::public.order_status else o.status end,
         o.created_at, o.picked_up_at
  from public.orders o
  join public.listings l on l.id = o.listing_id
  join public.canteens c on c.id = l.canteen_id
  where o.student_id = (select auth.uid())
  order by (o.status = 'reserved' and l.pickup_deadline > now()) desc, o.created_at desc
  limit 100;
$$;

-- ===========================================================================
-- 12. Grants
-- ===========================================================================
revoke all on function public.list_notifications(integer, timestamptz) from public, anon;
revoke all on function public.unread_notification_count() from public, anon;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon;
revoke all on function public.mark_all_notifications_read() from public, anon;
revoke all on function public.delete_menu_item(uuid) from public, anon;
revoke all on function public.canteen_categories() from public, anon;
revoke all on function public.add_menu_category(text) from public, anon;
revoke all on function public.delete_menu_category(uuid) from public, anon;
revoke all on function public.create_listing(uuid, integer, integer, timestamptz, text, text, timestamptz, timestamptz) from public, anon;
revoke all on function public.update_listing(uuid, integer, integer, timestamptz, timestamptz, timestamptz) from public, anon;
revoke all on function public.remove_listing(uuid) from public, anon;
revoke all on function public.canteen_list_listings(text) from public, anon;
revoke all on function public.canteen_pickup_history(timestamptz, integer, timestamptz) from public, anon;
revoke all on function public.admin_canteen_sales(uuid, text) from public, anon;
revoke all on function public.admin_deactivate_canteen(uuid) from public, anon;
revoke all on function public.get_my_orders() from public, anon;

grant execute on function public.list_notifications(integer, timestamptz) to authenticated;
grant execute on function public.unread_notification_count() to authenticated;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
grant execute on function public.delete_menu_item(uuid) to authenticated;
grant execute on function public.canteen_categories() to authenticated;
grant execute on function public.add_menu_category(text) to authenticated;
grant execute on function public.delete_menu_category(uuid) to authenticated;
grant execute on function public.create_listing(uuid, integer, integer, timestamptz, text, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.update_listing(uuid, integer, integer, timestamptz, timestamptz, timestamptz) to authenticated;
grant execute on function public.remove_listing(uuid) to authenticated;
grant execute on function public.canteen_list_listings(text) to authenticated;
grant execute on function public.canteen_pickup_history(timestamptz, integer, timestamptz) to authenticated;
grant execute on function public.admin_canteen_sales(uuid, text) to authenticated;
grant execute on function public.admin_deactivate_canteen(uuid) to authenticated;
grant execute on function public.get_my_orders() to authenticated;
