-- Redesign v2: admin canteen management.
-- * canteens.login_id (the shared staff "ID login"), one canteen account per canteen.
-- * admin_audit_log (read-only for admins; written by definer functions and Edge Functions).
-- * admin RPCs: list / get / history / update / deactivate / activate.
-- * get_campus_impact with a period and attention fields; get_my_weekly_impact.
-- * preview_pickup (read-only twin of confirm_pickup).
-- * Defense in depth: an inactive canteen has no canteen identity (private.current_canteen_id()
--   returns NULL), so every canteen policy and RPC rejects it; students never see its data.
-- New stable error codes: NOT_ADMIN, CANTEEN_NOT_FOUND, VALIDATION_ERROR.

-- ---------------------------------------------------------------------------
-- canteens.login_id
-- ---------------------------------------------------------------------------
alter table public.canteens
  add column login_id text not null
  default ('kantin-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

-- Nicer ids for rows that exist already: a slug of the name when it is valid and unique.
do $$
declare
  r record;
  v_slug text;
begin
  for r in select id, name from public.canteens order by created_at, id loop
    v_slug := regexp_replace(regexp_replace(lower(r.name), '[^a-z0-9]+', '-', 'g'), '^-+|-+$', '', 'g');
    v_slug := left(v_slug, 32);
    if v_slug ~ '^[a-z0-9][a-z0-9._-]{2,31}$'
       and not exists (select 1 from public.canteens c where c.login_id = v_slug) then
      update public.canteens set login_id = v_slug where id = r.id;
    end if;
  end loop;
end;
$$;

alter table public.canteens
  add constraint canteens_login_id_format check (login_id ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
  add constraint canteens_login_id_key unique (login_id);

-- The shared login id is not public: API roles read the other columns only.
-- (Admins get it through admin_list_canteens / admin_get_canteen.)
revoke select on public.canteens from authenticated;
grant select (id, name, location, is_active, created_at) on public.canteens to authenticated;

-- A canteen has at most one login account.
create unique index profiles_one_canteen_account_idx
  on public.profiles (canteen_id) where role = 'canteen';

-- ---------------------------------------------------------------------------
-- An inactive canteen has no staff identity. Policies and RPCs that scope by the caller's
-- canteen therefore reject it (NOT_ALLOWED / empty results) even if a session is still alive.
-- ---------------------------------------------------------------------------
create or replace function private.current_canteen_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.canteen_id
  from public.profiles p
  join public.canteens c on c.id = p.canteen_id
  where p.id = (select auth.uid()) and p.role = 'canteen' and c.is_active;
$$;

-- Students (and everyone else) never see menu items or listings of an inactive canteen.
drop policy menu_items_select on public.menu_items;
create policy menu_items_select on public.menu_items
  for select to authenticated
  using (
    (is_active and exists (
      select 1 from public.canteens c where c.id = menu_items.canteen_id and c.is_active))
    or canteen_id = (select private.current_canteen_id())
    or (select private.is_admin())
  );

drop policy listings_select on public.listings;
create policy listings_select on public.listings
  for select to authenticated
  using (
    (status = 'active' and exists (
      select 1 from public.canteens c where c.id = listings.canteen_id and c.is_active))
    or canteen_id = (select private.current_canteen_id())
    or (select private.is_admin())
  );

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action in (
    'canteen_created', 'canteen_updated', 'canteen_deactivated', 'canteen_reactivated',
    'password_reset'
  )),
  canteen_id uuid references public.canteens (id) on delete set null,
  -- Never passwords or secrets: counts, names and ids only.
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) <= 4096),
  created_at timestamptz not null default now()
);
create index admin_audit_log_canteen_created_idx on public.admin_audit_log (canteen_id, created_at desc);

alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;
create policy admin_audit_log_select_admin on public.admin_audit_log
  for select to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'NOT_ADMIN';
  end if;
end;
$$;
revoke all on function private.require_admin() from public;
grant execute on function private.require_admin() to authenticated;

create function private.write_audit(p_action text, p_canteen uuid, p_details jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_audit_log (actor_id, action, canteen_id, details)
  values ((select auth.uid()), p_action, p_canteen, coalesce(p_details, '{}'::jsonb));
$$;
revoke all on function private.write_audit(text, uuid, jsonb) from public;

-- "Active listing": status active and not past its deadline (the expiry job lags by up to a minute).
create function private.canteen_active_listings(p_canteen uuid)
returns table (listings integer, portions integer)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer, coalesce(sum(l.quantity_available), 0)::integer
  from public.listings l
  where l.canteen_id = p_canteen and l.status = 'active' and l.pickup_deadline > now();
$$;
revoke all on function private.canteen_active_listings(uuid) from public;

-- ---------------------------------------------------------------------------
-- admin_list_canteens
-- ---------------------------------------------------------------------------
create function public.admin_list_canteens()
returns table (
  id uuid,
  name text,
  location text,
  is_active boolean,
  login_id text,
  active_listings integer,
  active_portions integer,
  last_sign_in_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return query
  select c.id, c.name, c.location, c.is_active, c.login_id,
         (select a.listings from private.canteen_active_listings(c.id) a),
         (select a.portions from private.canteen_active_listings(c.id) a),
         (select u.last_sign_in_at
            from public.profiles p join auth.users u on u.id = p.id
           where p.canteen_id = c.id and p.role = 'canteen'
           limit 1),
         c.created_at
  from public.canteens c
  order by c.name, c.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_get_canteen: details and metrics
-- ---------------------------------------------------------------------------
create function public.admin_get_canteen(p_canteen_id uuid)
returns table (
  id uuid,
  name text,
  location text,
  is_active boolean,
  login_id text,
  has_account boolean,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  active_menu_items integer,
  active_listings integer,
  active_portions integer,
  pending_orders integer,
  portions_saved integer,
  rupiah_saved bigint,
  weekly_portions jsonb,
  top_items jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := private.today_jakarta();
begin
  perform private.require_admin();
  if p_canteen_id is null or not exists (select 1 from public.canteens c where c.id = p_canteen_id) then
    raise exception 'CANTEEN_NOT_FOUND';
  end if;
  return query
  with picked as (
    select o.quantity, o.unit_normal_price, o.unit_discount_price, o.picked_up_at, l.menu_item_id
    from public.orders o join public.listings l on l.id = o.listing_id
    where l.canteen_id = p_canteen_id and o.status = 'picked_up'
  )
  select c.id, c.name, c.location, c.is_active, c.login_id,
    exists (select 1 from public.profiles p where p.canteen_id = c.id and p.role = 'canteen'),
    (select u.last_sign_in_at from public.profiles p join auth.users u on u.id = p.id
      where p.canteen_id = c.id and p.role = 'canteen' limit 1),
    c.created_at,
    (select count(*)::integer from public.menu_items m where m.canteen_id = c.id and m.is_active),
    (select a.listings from private.canteen_active_listings(c.id) a),
    (select a.portions from private.canteen_active_listings(c.id) a),
    (select coalesce(sum(o.quantity), 0)::integer
       from public.orders o join public.listings l on l.id = o.listing_id
      where l.canteen_id = c.id and o.status = 'reserved' and l.pickup_deadline > now()),
    (select coalesce(sum(quantity), 0)::integer from picked),
    (select coalesce(sum((unit_normal_price - unit_discount_price)::bigint * quantity), 0)::bigint from picked),
    (select jsonb_agg(jsonb_build_object(
              'day', d.day,
              'portions', coalesce((select sum(p.quantity) from picked p
                 where (p.picked_up_at at time zone 'Asia/Jakarta')::date = d.day), 0)::integer)
            order by d.day)
       from (select (v_today - g) as day from generate_series(0, 6) g) d),
    (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'portions', t.qty) order by t.qty desc, t.name), '[]'::jsonb)
       from (select m.name, sum(p.quantity)::integer as qty
               from picked p join public.menu_items m on m.id = p.menu_item_id
              group by m.id, m.name
              order by sum(p.quantity) desc, m.name
              limit 3) t)
  from public.canteens c
  where c.id = p_canteen_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_canteen_history
-- ---------------------------------------------------------------------------
create function public.admin_canteen_history(p_canteen_id uuid, p_limit integer default 50)
returns table (
  id bigint,
  action text,
  details jsonb,
  actor_name text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_canteen_id is null or not exists (select 1 from public.canteens c where c.id = p_canteen_id) then
    raise exception 'CANTEEN_NOT_FOUND';
  end if;
  return query
  select a.id, a.action, a.details, p.display_name, a.created_at
  from public.admin_audit_log a
  left join public.profiles p on p.id = a.actor_id
  where a.canteen_id = p_canteen_id
  order by a.created_at desc, a.id desc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_update_canteen: name and location only (the login id never changes)
-- ---------------------------------------------------------------------------
create function public.admin_update_canteen(p_canteen_id uuid, p_name text, p_location text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := private.clean_listing_text(p_name, false);
  v_location text := private.clean_listing_text(p_location, false);
  v_old record;
begin
  perform private.require_admin();
  select c.name, c.location into v_old from public.canteens c where c.id = p_canteen_id for update;
  if not found then
    raise exception 'CANTEEN_NOT_FOUND';
  end if;
  if char_length(v_name) not between 2 and 60 or char_length(v_location) not between 2 and 120 then
    raise exception 'VALIDATION_ERROR';
  end if;
  if v_name = v_old.name and v_location = v_old.location then
    return;
  end if;
  update public.canteens set name = v_name, location = v_location where id = p_canteen_id;
  perform private.write_audit('canteen_updated', p_canteen_id, jsonb_build_object(
    'before', jsonb_build_object('name', v_old.name, 'location', v_old.location),
    'after', jsonb_build_object('name', v_name, 'location', v_location)));
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_deactivate_canteen / admin_activate_canteen
-- Deactivation: inactive flag, active listings closed, reserved orders cancelled (the stock of
-- each cancelled order returns exactly once, in the same transaction). Idempotent: a repeat call
-- finds nothing left to do and writes no second audit row.
-- ---------------------------------------------------------------------------
create function public.admin_deactivate_canteen(p_canteen_id uuid)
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

  -- Wait for in-flight reservations on this canteen's listings; later ones re-check the state.
  perform 1 from public.listings l where l.canteen_id = p_canteen_id for update;
  update public.canteens set is_active = false where id = p_canteen_id;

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

create function public.admin_activate_canteen(p_canteen_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_was_active boolean;
begin
  perform private.require_admin();
  select c.is_active into v_was_active from public.canteens c where c.id = p_canteen_id for update;
  if not found then
    raise exception 'CANTEEN_NOT_FOUND';
  end if;
  if v_was_active then
    return;
  end if;
  -- Listings stay closed and orders stay cancelled.
  update public.canteens set is_active = true where id = p_canteen_id;
  perform private.write_audit('canteen_reactivated', p_canteen_id, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- get_campus_impact(period): per-canteen rows for the admin dashboard.
-- period: 'week' (last 7 days), 'month' (last 30 days), 'all'. The activity fields feed the
-- "needs attention" list: inactive canteens, accounts that never signed in, no activity in 7 days.
-- ---------------------------------------------------------------------------
drop function public.get_campus_impact();

-- Stays SECURITY INVOKER like the original (RLS applies); the one auth.users value it needs
-- comes from a definer helper that returns NULL for everyone but admins.
create function private.canteen_last_sign_in(p_canteen uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select u.last_sign_in_at
  from public.profiles p join auth.users u on u.id = p.id
  where p.canteen_id = p_canteen and p.role = 'canteen' and private.is_admin()
  limit 1;
$$;
revoke all on function private.canteen_last_sign_in(uuid) from public;
grant execute on function private.canteen_last_sign_in(uuid) to authenticated;

create function public.get_campus_impact(p_period text default 'all')
returns table (
  canteen_id uuid,
  canteen_name text,
  portions_saved integer,
  rupiah_saved bigint,
  picked_up_orders integer,
  is_active boolean,
  has_account boolean,
  last_sign_in_at timestamptz,
  last_activity_at timestamptz
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_since timestamptz;
begin
  if not private.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;
  v_since := case coalesce(p_period, 'all')
    when 'week' then now() - interval '7 days'
    when 'month' then now() - interval '30 days'
    when 'all' then '-infinity'::timestamptz
    else null
  end;
  if v_since is null then
    raise exception 'INVALID_INPUT';
  end if;
  return query
  select
    c.id,
    c.name,
    coalesce(sum(o.quantity) filter (where o.picked_up_at >= v_since), 0)::integer,
    coalesce(sum((o.unit_normal_price - o.unit_discount_price)::bigint * o.quantity)
      filter (where o.picked_up_at >= v_since), 0)::bigint,
    (count(o.id) filter (where o.picked_up_at >= v_since))::integer,
    c.is_active,
    exists (select 1 from public.profiles p where p.canteen_id = c.id and p.role = 'canteen'),
    private.canteen_last_sign_in(c.id),
    greatest(
      (select max(l2.created_at) from public.listings l2 where l2.canteen_id = c.id),
      max(o.created_at)
    )
  from public.canteens c
  left join public.listings l on l.canteen_id = c.id
  left join public.orders o on o.listing_id = l.id and o.status = 'picked_up'
  group by c.id, c.name, c.is_active
  order by 3 desc, c.name;
end;
$$;

-- ---------------------------------------------------------------------------
-- get_my_weekly_impact: portions picked up per day for the last 7 days (Asia/Jakarta), oldest first.
-- ---------------------------------------------------------------------------
create function public.get_my_weekly_impact()
returns table (day date, portions integer, rupiah_saved bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.day,
    coalesce(sum(o.quantity), 0)::integer,
    coalesce(sum((o.unit_normal_price - o.unit_discount_price)::bigint * o.quantity), 0)::bigint
  from (select (private.today_jakarta() - g) as day from generate_series(0, 6) g) d
  left join public.orders o
    on o.student_id = (select auth.uid()) and o.status = 'picked_up'
   and (o.picked_up_at at time zone 'Asia/Jakarta')::date = d.day
  group by d.day
  order by d.day;
$$;

-- ---------------------------------------------------------------------------
-- preview_pickup: read-only twin of confirm_pickup. Same ownership, status and deadline checks
-- and the same error codes, so the canteen sees the order before handing the food over.
-- ---------------------------------------------------------------------------
create function public.preview_pickup(p_code text)
returns table (
  order_id uuid,
  listing_title text,
  quantity integer,
  unit_discount_price integer,
  total_due integer,
  student_name text,
  pickup_deadline timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_canteen uuid := private.current_canteen_id();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[[:space:]-]', '', 'g'));
  v_order record;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_code !~ '^[A-HJ-NP-Z2-9]{8}$' then
    raise exception 'INVALID_CODE';
  end if;

  select o.id, o.status, o.quantity, o.unit_discount_price, l.title, l.pickup_deadline,
         p.display_name
  into v_order
  from public.orders o
  join public.listings l on l.id = o.listing_id
  join public.profiles p on p.id = o.student_id
  where o.pickup_code = v_code and l.canteen_id = v_canteen;

  if not found then
    raise exception 'INVALID_CODE';
  end if;
  if v_order.status = 'picked_up' then
    raise exception 'ALREADY_PICKED_UP';
  end if;
  if v_order.status = 'expired' or (v_order.status = 'reserved' and v_order.pickup_deadline <= now()) then
    raise exception 'DEADLINE_PASSED';
  end if;
  if v_order.status <> 'reserved' then
    raise exception 'INVALID_STATUS';
  end if;

  return query select v_order.id, v_order.title, v_order.quantity, v_order.unit_discount_price,
    v_order.quantity * v_order.unit_discount_price, v_order.display_name, v_order.pickup_deadline;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function public.admin_list_canteens() from public, anon;
revoke all on function public.admin_get_canteen(uuid) from public, anon;
revoke all on function public.admin_canteen_history(uuid, integer) from public, anon;
revoke all on function public.admin_update_canteen(uuid, text, text) from public, anon;
revoke all on function public.admin_deactivate_canteen(uuid) from public, anon;
revoke all on function public.admin_activate_canteen(uuid) from public, anon;
revoke all on function public.get_campus_impact(text) from public, anon;
revoke all on function public.get_my_weekly_impact() from public, anon;
revoke all on function public.preview_pickup(text) from public, anon;
grant execute on function public.admin_list_canteens() to authenticated;
grant execute on function public.admin_get_canteen(uuid) to authenticated;
grant execute on function public.admin_canteen_history(uuid, integer) to authenticated;
grant execute on function public.admin_update_canteen(uuid, text, text) to authenticated;
grant execute on function public.admin_deactivate_canteen(uuid) to authenticated;
grant execute on function public.admin_activate_canteen(uuid) to authenticated;
grant execute on function public.get_campus_impact(text) to authenticated;
grant execute on function public.get_my_weekly_impact() to authenticated;
grant execute on function public.preview_pickup(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Login ids live in the internal domain @canteen.test, but public sign-up is open, so someone could
-- register such an address first (it cannot be told apart from an admin-created one at insert
-- time). admin-create-canteen may reclaim an address held by a plain student account that has no
-- orders. Service role only.
-- ---------------------------------------------------------------------------
create function public.admin_find_unused_student_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  join public.profiles p on p.id = u.id and p.role = 'student'
  where lower(u.email) = lower(p_email)
    and not exists (select 1 from public.orders o where o.student_id = u.id);
$$;
revoke all on function public.admin_find_unused_student_by_email(text) from public, anon, authenticated;
grant execute on function public.admin_find_unused_student_by_email(text) to service_role;
