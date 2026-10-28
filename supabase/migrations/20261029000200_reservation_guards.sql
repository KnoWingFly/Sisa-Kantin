-- Phase 2 hardening (from the Phase 2 security and spec reviews).
-- LIMIT_REACHED / INVALID_INPUT carry a HINT naming the specific rule, so the
-- client can show a precise message while the error code itself stays stable.

-- ---------------------------------------------------------------------------
-- Listing text: no control, zero-width or bidi characters; description keeps
-- single line breaks only (no runs of blank lines).
-- ---------------------------------------------------------------------------
create function private.clean_listing_text(raw text, allow_newlines boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(
    case when allow_newlines then
      regexp_replace(
        regexp_replace(
          regexp_replace(coalesce(raw, ''), E'\r\n?', E'\n', 'g'),
          E'[\u0001-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩﻿]', '', 'g'),
        E'\n{3,}', E'\n\n', 'g')
    else
      regexp_replace(coalesce(raw, ''),
        E'[[:cntrl:]​-‏‪-‮⁦-⁩﻿]', '', 'g')
    end,
    E' \n');
$$;
revoke all on function private.clean_listing_text(text, boolean) from public;

alter table public.listings add constraint listings_title_clean check (
  title = btrim(title)
  and title !~ E'[[:cntrl:]​-‏‪-‮⁦-⁩﻿]'
);
alter table public.listings add constraint listings_description_clean check (
  description !~ E'[\u0001-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩﻿]'
  and description !~ E'\n{3,}'
);

-- ---------------------------------------------------------------------------
-- Photo paths: "<canteen uuid>/<name>.<jpg|jpeg|png|webp>", no dot-only names.
-- ---------------------------------------------------------------------------
alter table public.listings drop constraint listings_photo_path_owner;
alter table public.listings add constraint listings_photo_path_owner check (
  photo_path is null
  or (
    photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-][A-Za-z0-9_-]{0,179}\.(jpg|jpeg|png|webp)$'
    and split_part(photo_path, '/', 1) = canteen_id::text
  )
);

-- ---------------------------------------------------------------------------
-- Listing status machine: draft -> active|closed|expired, active -> closed|expired.
-- closed and expired are final.
-- ---------------------------------------------------------------------------
create function private.enforce_listing_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and not (
       (old.status = 'draft' and new.status in ('active', 'closed', 'expired'))
       or (old.status = 'active' and new.status in ('closed', 'expired'))
     ) then
    raise exception 'INVALID_STATUS';
  end if;
  if new.canteen_id <> old.canteen_id or new.menu_item_id <> old.menu_item_id then
    raise exception 'INVALID_INPUT';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_listing_transition() from public;

create trigger listings_enforce_transition
  before update on public.listings
  for each row execute function private.enforce_listing_transition();

-- Order status errors no longer expose internal state in DETAIL.
create or replace function private.enforce_order_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if old.status <> 'reserved' or new.status not in ('picked_up', 'expired', 'cancelled') then
      raise exception 'INVALID_STATUS';
    end if;
  end if;
  if new.listing_id <> old.listing_id or new.student_id <> old.student_id
     or new.quantity <> old.quantity or new.unit_normal_price <> old.unit_normal_price
     or new.unit_discount_price <> old.unit_discount_price or new.pickup_code <> old.pickup_code then
    raise exception 'INVALID_STATUS';
  end if;
  return new;
end;
$$;

create index orders_student_created_idx on public.orders (student_id, created_at);

-- ---------------------------------------------------------------------------
-- reserve_listing: + abuse throttles, + inactive canteen/item check, stable errors.
-- ---------------------------------------------------------------------------
create or replace function public.reserve_listing(p_listing_id uuid, p_quantity integer)
returns table (order_id uuid, pickup_code text, quantity integer, unit_discount_price integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_per_order constant integer := 3;
  c_max_active_orders constant integer := 3;
  c_max_orders_per_day constant integer := 10;
  c_max_no_shows_per_week constant integer := 3;
  v_uid uuid := auth.uid();
  v_count integer;
  v_listing record;
  v_state record;
  v_code text;
  v_order_id uuid;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  -- Serialises one student's reservations so the limits below cannot be raced.
  perform 1 from public.profiles p where p.id = v_uid and p.role = 'student' for update;
  if not found then
    raise exception 'NOT_ALLOWED';
  end if;

  if p_quantity is null or p_quantity < 1 then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_quantity > c_max_per_order then
    raise exception 'LIMIT_REACHED' using hint = 'PORTIONS_PER_ORDER';
  end if;

  select count(*) into v_count
  from public.orders o join public.listings l on l.id = o.listing_id
  where o.student_id = v_uid and o.status = 'reserved' and l.pickup_deadline > now();
  if v_count >= c_max_active_orders then
    raise exception 'LIMIT_REACHED' using hint = 'ACTIVE_ORDERS';
  end if;

  select count(*) into v_count
  from public.orders o
  where o.student_id = v_uid and o.created_at > now() - interval '24 hours';
  if v_count >= c_max_orders_per_day then
    raise exception 'LIMIT_REACHED' using hint = 'DAILY_ORDERS';
  end if;

  select count(*) into v_count
  from public.orders o
  where o.student_id = v_uid and o.status = 'expired' and o.created_at > now() - interval '7 days';
  if v_count >= c_max_no_shows_per_week then
    raise exception 'LIMIT_REACHED' using hint = 'NO_SHOWS';
  end if;

  -- Guarded decrement: the row lock makes concurrent callers re-check the predicate.
  update public.listings l
  set quantity_available = l.quantity_available - p_quantity
  where l.id = p_listing_id
    and l.status = 'active'
    and l.pickup_deadline > now()
    and l.quantity_available >= p_quantity
    and exists (select 1 from public.canteens c where c.id = l.canteen_id and c.is_active)
    and exists (select 1 from public.menu_items m where m.id = l.menu_item_id and m.is_active)
  returning l.id, l.discount_price, l.menu_item_id into v_listing;

  if not found then
    select l.status, l.pickup_deadline, l.quantity_available,
           c.is_active and m.is_active as open
    into v_state
    from public.listings l
    join public.canteens c on c.id = l.canteen_id
    join public.menu_items m on m.id = l.menu_item_id
    where l.id = p_listing_id;
    if not found or v_state.status <> 'active' or not v_state.open then
      raise exception 'LISTING_CLOSED';
    elsif v_state.pickup_deadline <= now() then
      raise exception 'DEADLINE_PASSED';
    else
      raise exception 'INSUFFICIENT_STOCK';
    end if;
  end if;

  for attempt in 1..5 loop
    v_code := private.generate_pickup_code();
    begin
      insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code)
      select v_listing.id, v_uid, p_quantity, m.normal_price, v_listing.discount_price, v_code
      from public.menu_items m where m.id = v_listing.menu_item_id
      returning id into v_order_id;
      exit;
    exception when unique_violation then
      if attempt = 5 then
        -- Practically unreachable (40-bit codes); never leak constraint names.
        raise exception 'UNKNOWN';
      end if;
    end;
  end loop;

  return query select v_order_id, v_code, p_quantity, v_listing.discount_price;
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_order: + daily cancellation cap (prevents reserve/cancel churn).
-- ---------------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_cancels_per_day constant integer := 5;
  v_uid uuid := auth.uid();
  v_order record;
  v_cancels integer;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;

  select o.id, o.student_id, o.status, o.quantity, o.listing_id, l.pickup_deadline
  into v_order
  from public.orders o join public.listings l on l.id = o.listing_id
  where o.id = p_order_id
  for update of o;

  if not found or v_order.student_id <> v_uid then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_order.status <> 'reserved' then
    raise exception 'INVALID_STATUS';
  end if;
  if v_order.pickup_deadline <= now() then
    raise exception 'DEADLINE_PASSED';
  end if;

  -- Orders have no cancellation timestamp; the creation time of cancelled orders
  -- is a close, conservative proxy for "cancelled in the last 24 hours".
  select count(*) into v_cancels
  from public.orders o
  where o.student_id = v_uid and o.status = 'cancelled' and o.created_at > now() - interval '24 hours';
  if v_cancels >= c_max_cancels_per_day then
    raise exception 'LIMIT_REACHED' using hint = 'DAILY_CANCELS';
  end if;

  update public.orders set status = 'cancelled'
  where id = v_order.id and status = 'reserved';

  update public.listings
  set quantity_available = quantity_available + v_order.quantity
  where id = v_order.listing_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- create_listing: + text cleaning, + min deadline, + active-listing cap,
-- + photo must exist in the caller's folder.
-- ---------------------------------------------------------------------------
create or replace function public.create_listing(
  p_menu_item_id uuid,
  p_quantity integer,
  p_discount_price integer,
  p_pickup_deadline timestamptz,
  p_title text default null,
  p_description text default null,
  p_photo_path text default null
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
  v_description text := private.clean_listing_text(p_description, true);
  v_photo text := nullif(btrim(coalesce(p_photo_path, '')), '');
  v_id uuid;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;

  select m.id, m.canteen_id, m.name, m.normal_price, m.is_active into v_item
  from public.menu_items m where m.id = p_menu_item_id;
  if not found or v_item.canteen_id <> v_canteen then
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_item.is_active then
    raise exception 'INVALID_INPUT' using hint = 'MENU_ITEM_INACTIVE';
  end if;

  if p_quantity is null or p_quantity <= 0 or p_quantity > 10000 then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_discount_price is null or p_discount_price < 0 or p_discount_price >= v_item.normal_price then
    raise exception 'INVALID_PRICE';
  end if;
  if p_pickup_deadline is null or p_pickup_deadline <= now() then
    raise exception 'DEADLINE_PASSED';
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
  if char_length(v_title) > 120 or char_length(v_description) > 1000 then
    raise exception 'INVALID_INPUT' using hint = 'TEXT_TOO_LONG';
  end if;

  if v_photo is not null and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'listing-photos' and o.name = v_photo
      and (storage.foldername(o.name))[1] = v_canteen::text
  ) then
    raise exception 'INVALID_INPUT' using hint = 'PHOTO_MISSING';
  end if;

  -- Serialise listing creation per canteen so the cap cannot be raced.
  perform 1 from public.canteens c where c.id = v_canteen for update;
  if (select count(*) from public.listings l
      where l.canteen_id = v_canteen and l.status = 'active' and l.pickup_deadline > now())
     >= c_max_active_listings then
    raise exception 'LIMIT_REACHED' using hint = 'ACTIVE_LISTINGS';
  end if;

  insert into public.listings (
    menu_item_id, canteen_id, title, description, photo_path,
    quantity_total, quantity_available, discount_price, pickup_deadline, status
  ) values (
    v_item.id, v_canteen, v_title, v_description, v_photo,
    p_quantity, p_quantity, p_discount_price, p_pickup_deadline, 'active'
  )
  returning id into v_id;
  return v_id;
exception
  when check_violation then
    raise exception 'INVALID_INPUT';
end;
$$;

-- ---------------------------------------------------------------------------
-- get_my_orders: live orders first so a pickup code can never scroll out.
-- ---------------------------------------------------------------------------
create or replace function public.get_my_orders()
returns table (
  id uuid,
  listing_id uuid,
  listing_title text,
  canteen_name text,
  pickup_deadline timestamptz,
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
  select o.id, o.listing_id, l.title, c.name, l.pickup_deadline, o.quantity,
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

-- The expiry job runs as postgres via pg_cron; it does not need definer rights.
alter function private.expire_overdue() security invoker;

-- create or replace keeps existing ACLs; restate them for clarity.
revoke all on function public.reserve_listing(uuid, integer) from public, anon;
revoke all on function public.cancel_order(uuid) from public, anon;
revoke all on function public.create_listing(uuid, integer, integer, timestamptz, text, text, text) from public, anon;
revoke all on function public.get_my_orders() from public, anon;
grant execute on function public.reserve_listing(uuid, integer) to authenticated;
grant execute on function public.cancel_order(uuid) to authenticated;
grant execute on function public.create_listing(uuid, integer, integer, timestamptz, text, text, text) to authenticated;
grant execute on function public.get_my_orders() to authenticated;
