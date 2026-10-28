-- Phase 2: reservations. RPCs with stable error codes, order status machine,
-- expiry job (pg_cron, pure SQL) and Realtime on listings.
--
-- Error codes are raised as the exception MESSAGE (SQLSTATE P0001) so clients
-- can map them to i18n keys: NOT_ALLOWED, INVALID_QUANTITY, INSUFFICIENT_STOCK,
-- LISTING_CLOSED, DEADLINE_PASSED, LIMIT_REACHED, INVALID_STATUS, INVALID_PRICE,
-- INVALID_INPUT, NOT_FOUND.

-- Listings point at their canteen directly (needed for joins and integrity).
alter table public.listings
  add constraint listings_canteen_id_fkey foreign key (canteen_id)
  references public.canteens (id) on delete cascade;

-- ---------------------------------------------------------------------------
-- Order status machine: reserved -> picked_up | expired | cancelled. Nothing else.
-- Applies to every writer, including privileged ones.
-- ---------------------------------------------------------------------------
create function private.enforce_order_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if old.status <> 'reserved' or new.status not in ('picked_up', 'expired', 'cancelled') then
      raise exception 'INVALID_STATUS' using detail = format('%s -> %s', old.status, new.status);
    end if;
  end if;
  -- Snapshot fields never change after creation.
  if new.listing_id <> old.listing_id or new.student_id <> old.student_id
     or new.quantity <> old.quantity or new.unit_normal_price <> old.unit_normal_price
     or new.unit_discount_price <> old.unit_discount_price or new.pickup_code <> old.pickup_code then
    raise exception 'INVALID_STATUS' using detail = 'order snapshot fields are immutable';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_order_transition() from public;

create trigger orders_enforce_transition
  before update on public.orders
  for each row execute function private.enforce_order_transition();

-- ---------------------------------------------------------------------------
-- Pickup code: 8 chars from a 32-char alphabet without 0/O/1/I.
-- 256 is a multiple of 32, so (byte % 32) is uniform. Source: pgcrypto CSPRNG.
-- ---------------------------------------------------------------------------
create function private.generate_pickup_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(8);
  v_code text := '';
begin
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  return v_code;
end;
$$;
revoke all on function private.generate_pickup_code() from public;

-- ---------------------------------------------------------------------------
-- reserve_listing: one transaction; guarded UPDATE prevents oversell.
-- ---------------------------------------------------------------------------
create function public.reserve_listing(p_listing_id uuid, p_quantity integer)
returns table (order_id uuid, pickup_code text, quantity integer, unit_discount_price integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_per_order constant integer := 3;
  c_max_active_orders constant integer := 3;
  v_uid uuid := auth.uid();
  v_active integer;
  v_listing record;
  v_state record;
  v_code text;
  v_order_id uuid;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  -- Lock the caller's profile: serialises concurrent reservations by the same student
  -- so the active-order limit cannot be raced.
  perform 1 from public.profiles p where p.id = v_uid and p.role = 'student' for update;
  if not found then
    raise exception 'NOT_ALLOWED';
  end if;

  if p_quantity is null or p_quantity < 1 then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_quantity > c_max_per_order then
    raise exception 'LIMIT_REACHED' using detail = 'max portions per order';
  end if;

  select count(*) into v_active
  from public.orders o
  join public.listings l on l.id = o.listing_id
  where o.student_id = v_uid and o.status = 'reserved' and l.pickup_deadline > now();
  if v_active >= c_max_active_orders then
    raise exception 'LIMIT_REACHED' using detail = 'max active orders';
  end if;

  -- Guarded decrement: the row lock makes concurrent callers re-check the predicate.
  update public.listings l
  set quantity_available = l.quantity_available - p_quantity
  where l.id = p_listing_id
    and l.status = 'active'
    and l.pickup_deadline > now()
    and l.quantity_available >= p_quantity
  returning l.id, l.discount_price, l.menu_item_id into v_listing;

  if not found then
    select l.status, l.pickup_deadline into v_state
    from public.listings l where l.id = p_listing_id;
    if not found or v_state.status <> 'active' then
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
        raise;
      end if;
    end;
  end loop;

  return query select v_order_id, v_code, p_quantity, v_listing.discount_price;
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_order: only the owner, only while reserved and before the deadline.
-- Stock is returned exactly once because only one transition out of 'reserved' can win.
-- ---------------------------------------------------------------------------
create function public.cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order record;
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

  update public.orders set status = 'cancelled'
  where id = v_order.id and status = 'reserved';

  update public.listings
  set quantity_available = quantity_available + v_order.quantity
  where id = v_order.listing_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- create_listing: canteen staff only, for their own menu items.
-- ---------------------------------------------------------------------------
create function public.create_listing(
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
  c_max_deadline constant interval := interval '24 hours';
  v_canteen uuid := private.current_canteen_id();
  v_item record;
  v_title text;
  v_description text := btrim(coalesce(p_description, ''));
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
    raise exception 'INVALID_INPUT' using detail = 'menu item inactive';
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
  if p_pickup_deadline > now() + c_max_deadline then
    raise exception 'INVALID_INPUT' using detail = 'deadline too far';
  end if;

  v_title := btrim(coalesce(nullif(btrim(p_title), ''), v_item.name));
  if char_length(v_title) > 120 or char_length(v_description) > 1000 then
    raise exception 'INVALID_INPUT' using detail = 'text too long';
  end if;

  insert into public.listings (
    menu_item_id, canteen_id, title, description, photo_path,
    quantity_total, quantity_available, discount_price, pickup_deadline, status
  ) values (
    v_item.id, v_canteen, v_title, v_description, nullif(btrim(p_photo_path), ''),
    p_quantity, p_quantity, p_discount_price, p_pickup_deadline, 'active'
  )
  returning id into v_id;
  return v_id;
exception
  when check_violation then
    -- e.g. photo_path outside the canteen folder
    raise exception 'INVALID_INPUT';
end;
$$;

-- ---------------------------------------------------------------------------
-- get_my_orders: the only way to read a pickup code (caller's own orders).
-- ---------------------------------------------------------------------------
create function public.get_my_orders()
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
         -- An overdue order the cron job has not processed yet is shown as expired.
         case when o.status = 'reserved' and l.pickup_deadline <= now()
              then 'expired'::public.order_status else o.status end,
         o.created_at, o.picked_up_at
  from public.orders o
  join public.listings l on l.id = o.listing_id
  join public.canteens c on c.id = l.canteen_id
  where o.student_id = (select auth.uid())
  order by o.created_at desc
  limit 100;
$$;

-- ---------------------------------------------------------------------------
-- expire_overdue: marks overdue reserved orders expired, returns their stock
-- exactly once, then expires overdue active listings. Idempotent. Run by pg_cron.
-- ---------------------------------------------------------------------------
create function private.expire_overdue()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expired integer;
begin
  with expired as (
    update public.orders o
    set status = 'expired'
    from public.listings l
    where l.id = o.listing_id and o.status = 'reserved' and l.pickup_deadline <= now()
    returning o.listing_id, o.quantity
  ), per_listing as (
    select listing_id, sum(quantity)::integer as qty, count(*)::integer as n
    from expired group by listing_id
  ), restocked as (
    update public.listings l
    set quantity_available = l.quantity_available + p.qty
    from per_listing p
    where l.id = p.listing_id
    returning p.n
  )
  select coalesce(sum(n), 0)::integer into v_expired from restocked;

  update public.listings
  set status = 'expired'
  where status in ('active', 'draft') and pickup_deadline <= now();

  return v_expired;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants: RPCs for signed-in users only; the expiry job is internal.
-- ---------------------------------------------------------------------------
revoke all on function public.reserve_listing(uuid, integer) from public, anon;
revoke all on function public.cancel_order(uuid) from public, anon;
revoke all on function public.create_listing(uuid, integer, integer, timestamptz, text, text, text) from public, anon;
revoke all on function public.get_my_orders() from public, anon;
revoke all on function private.expire_overdue() from public, anon, authenticated;
grant execute on function public.reserve_listing(uuid, integer) to authenticated;
grant execute on function public.cancel_order(uuid) to authenticated;
grant execute on function public.create_listing(uuid, integer, integer, timestamptz, text, text, text) to authenticated;
grant execute on function public.get_my_orders() to authenticated;

-- ---------------------------------------------------------------------------
-- pg_cron: run the expiry every minute (pure SQL, no pg_net).
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;

select cron.unschedule(jobid) from cron.job where jobname = 'expire-overdue';
select cron.schedule('expire-overdue', '* * * * *', 'select private.expire_overdue();');

-- ---------------------------------------------------------------------------
-- Realtime: stream listing changes (RLS applies to subscribers).
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.listings;
