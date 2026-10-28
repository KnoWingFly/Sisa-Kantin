-- Phase 3: canteen tools. Daily-log batch upsert, pickup confirmation,
-- today's summary, and tighter menu-item privileges.
-- New stable error codes: INVALID_CODE, ALREADY_PICKED_UP.

-- "Today" for a canteen is the calendar date in Asia/Jakarta.
create function private.today_jakarta()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Jakarta')::date;
$$;
revoke all on function private.today_jakarta() from public;
grant execute on function private.today_jakarta() to authenticated;

-- ---------------------------------------------------------------------------
-- Menu items: staff edit only these columns and never hard-delete (a delete
-- would cascade away daily logs and listings). Items are deactivated instead.
-- ---------------------------------------------------------------------------
revoke insert, update, delete on public.menu_items from authenticated;
grant insert (canteen_id, name, normal_price, category, is_active) on public.menu_items to authenticated;
grant update (name, normal_price, category, is_active) on public.menu_items to authenticated;
drop policy menu_items_delete_own on public.menu_items;

alter table public.menu_items add constraint menu_items_text_clean check (
  name = btrim(name)
  and name !~ E'[[:cntrl:]​-‏‪-‮⁦-⁩﻿]'
  and category = btrim(category)
  and category !~ E'[[:cntrl:]​-‏‪-‮⁦-⁩﻿]'
);

-- ---------------------------------------------------------------------------
-- upsert_daily_logs: one batch per day. SECURITY INVOKER, so RLS and column
-- grants apply; the checks below give stable error codes before the insert.
-- p_entries: [{"menu_item_id": uuid, "produced": int, "sold": int}, ...]
-- ---------------------------------------------------------------------------
create function public.upsert_daily_logs(p_log_date date, p_entries jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_max_entries constant integer := 200;
  c_max_days_back constant integer := 7;
  v_canteen uuid := private.current_canteen_id();
  v_today date := private.today_jakarta();
  v_rows jsonb;
  v_count integer;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_log_date is null or p_log_date > v_today or p_log_date < v_today - c_max_days_back then
    raise exception 'INVALID_INPUT' using hint = 'LOG_DATE';
  end if;
  if p_entries is null or jsonb_typeof(p_entries) <> 'array'
     or jsonb_array_length(p_entries) = 0 or jsonb_array_length(p_entries) > c_max_entries then
    raise exception 'INVALID_INPUT';
  end if;

  -- Parse once; malformed values (non-uuid, non-integer) become INVALID_INPUT.
  begin
    select coalesce(jsonb_agg(jsonb_build_object(
             'menu_item_id', e.menu_item_id, 'produced', e.produced, 'sold', e.sold)), '[]'::jsonb)
    into v_rows
    from jsonb_to_recordset(p_entries) as e(menu_item_id uuid, produced integer, sold integer);
  exception when others then
    raise exception 'INVALID_INPUT';
  end;

  if exists (
    select 1 from jsonb_to_recordset(v_rows) as e(menu_item_id uuid, produced integer, sold integer)
    where e.menu_item_id is null or e.produced is null or e.sold is null
       or e.produced < 0 or e.sold < 0 or e.produced > 100000
  ) then
    raise exception 'INVALID_INPUT';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(v_rows) as e(menu_item_id uuid, produced integer, sold integer)
    where e.sold > e.produced
  ) then
    raise exception 'INVALID_INPUT' using hint = 'SOLD_GT_PRODUCED';
  end if;
  if (select count(distinct e.menu_item_id) <> count(*)
      from jsonb_to_recordset(v_rows) as e(menu_item_id uuid)) then
    raise exception 'INVALID_INPUT' using hint = 'DUPLICATE_ITEM';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(v_rows) as e(menu_item_id uuid)
    where not exists (
      select 1 from public.menu_items m where m.id = e.menu_item_id and m.canteen_id = v_canteen
    )
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  insert into public.daily_logs (menu_item_id, log_date, produced, sold)
  select e.menu_item_id, p_log_date, e.produced, e.sold
  from jsonb_to_recordset(v_rows) as e(menu_item_id uuid, produced integer, sold integer)
  on conflict (menu_item_id, log_date)
  do update set produced = excluded.produced, sold = excluded.sold;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- confirm_pickup: the canteen types the code; the code is compared in the DB.
-- Wrong code and "another canteen's code" give the same INVALID_CODE so staff
-- cannot probe other canteens' orders.
-- ---------------------------------------------------------------------------
create function public.confirm_pickup(p_code text)
returns table (
  order_id uuid,
  listing_title text,
  quantity integer,
  unit_discount_price integer,
  total_due integer
)
language plpgsql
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

  select o.id, o.status, o.quantity, o.unit_discount_price, l.title, l.pickup_deadline
  into v_order
  from public.orders o
  join public.listings l on l.id = o.listing_id
  where o.pickup_code = v_code and l.canteen_id = v_canteen
  for update of o;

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

  update public.orders
  set status = 'picked_up', picked_up_at = now()
  where id = v_order.id and status = 'reserved';

  return query select v_order.id, v_order.title, v_order.quantity, v_order.unit_discount_price,
    v_order.quantity * v_order.unit_discount_price;
end;
$$;

-- ---------------------------------------------------------------------------
-- Today's summary for the caller's canteen (SECURITY INVOKER: RLS applies).
-- ---------------------------------------------------------------------------
create function public.get_canteen_today_summary()
returns table (
  logged_items integer,
  produced integer,
  leftover integer,
  listed_portions integer,
  reserved_portions integer,
  picked_up_portions integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with ctx as (
    select private.current_canteen_id() as canteen,
           private.today_jakarta() as d,
           (private.today_jakarta()::timestamp at time zone 'Asia/Jakarta') as start_ts,
           ((private.today_jakarta() + 1)::timestamp at time zone 'Asia/Jakarta') as end_ts
  ), logs as (
    select dl.produced, dl.leftover from public.daily_logs dl
    join public.menu_items m on m.id = dl.menu_item_id
    cross join ctx
    where m.canteen_id = ctx.canteen and dl.log_date = ctx.d
  ), own_orders as (
    -- Never o.*: pickup_code is not readable by API roles.
    select o.quantity, o.status, o.created_at, o.picked_up_at from public.orders o
    join public.listings l on l.id = o.listing_id
    cross join ctx
    where l.canteen_id = ctx.canteen
  )
  select
    (select count(*)::integer from logs),
    (select coalesce(sum(produced), 0)::integer from logs),
    (select coalesce(sum(leftover), 0)::integer from logs),
    (select coalesce(sum(l.quantity_total), 0)::integer from public.listings l, ctx
      where l.canteen_id = ctx.canteen and l.status <> 'draft'
        and l.created_at >= ctx.start_ts and l.created_at < ctx.end_ts),
    (select coalesce(sum(o.quantity), 0)::integer from own_orders o, ctx
      where o.status = 'reserved' and o.created_at >= ctx.start_ts and o.created_at < ctx.end_ts),
    (select coalesce(sum(o.quantity), 0)::integer from own_orders o, ctx
      where o.status = 'picked_up' and o.picked_up_at >= ctx.start_ts and o.picked_up_at < ctx.end_ts);
$$;

revoke all on function public.upsert_daily_logs(date, jsonb) from public, anon;
revoke all on function public.confirm_pickup(text) from public, anon;
revoke all on function public.get_canteen_today_summary() from public, anon;
grant execute on function public.upsert_daily_logs(date, jsonb) to authenticated;
grant execute on function public.confirm_pickup(text) to authenticated;
grant execute on function public.get_canteen_today_summary() to authenticated;
