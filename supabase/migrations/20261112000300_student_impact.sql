-- Student impact v2: the Dampak page as a small garden.
--
-- The old page only had all-time totals and a rolling 7-day chart. This adds the real data it
-- needs: an all-time overview (canteens, first pickup, weekly goal), the current calendar week
-- (Mon-Sun Jakarta) next to the previous week, per-canteen totals, recent rescues with their
-- order context, and an aggregate-only campus summary.
--
-- Personal RPCs are SECURITY DEFINER because they read `orders` rows that RLS already narrows to
-- the caller, but they must also read `listings`, `canteens` and `menu_items` snapshots that may
-- be invisible after a listing closes. Every one filters `student_id = auth.uid()` explicitly.
-- `get_campus_impact_summary` returns aggregates only; it never exposes a student id.
--
-- The weekly goal lives on `profiles.weekly_goal_portions`, writable only through
-- `set_my_weekly_goal` (profiles column grants stay display_name + preferred_language).

alter table public.profiles
  add column weekly_goal_portions integer not null default 10;
alter table public.profiles
  add constraint profiles_weekly_goal_portions_check
  check (weekly_goal_portions between 3 and 21);

-- Recent rescues sort by pickup time; the existing (student_id, status) index does not.
create index orders_student_picked_up_idx
  on public.orders (student_id, picked_up_at desc)
  where status = 'picked_up';

-- ---------------------------------------------------------------------------
-- All-time overview: money saved, portions, orders, canteens, first pickup, goal.
-- ---------------------------------------------------------------------------
create function public.get_my_impact_overview()
returns table (
  portions_saved integer,
  rupiah_saved bigint,
  picked_up_orders integer,
  canteens_helped integer,
  first_pickup_at timestamptz,
  weekly_goal_portions integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(sum(o.quantity), 0)::integer,
    coalesce(sum((o.unit_normal_price - o.unit_discount_price)::bigint * o.quantity), 0)::bigint,
    count(o.id)::integer,
    count(distinct l.canteen_id)::integer,
    min(o.picked_up_at),
    coalesce(
      (select p.weekly_goal_portions from public.profiles p where p.id = (select auth.uid())),
      10
    )
  from public.orders o
  join public.listings l on l.id = o.listing_id
  where o.student_id = (select auth.uid()) and o.status = 'picked_up';
$$;

-- ---------------------------------------------------------------------------
-- Current calendar week (Monday-Sunday, Asia/Jakarta), one row per day.
-- `week_*` and `previous_week_portions` repeat on each row so the client needs one query.
-- Days after today are included with 0 portions and stay visible in the garden.
-- ---------------------------------------------------------------------------
create function public.get_my_week_impact()
returns table (
  day date,
  portions integer,
  rupiah_saved bigint,
  week_start date,
  week_end date,
  week_portions integer,
  week_rupiah_saved bigint,
  week_canteens integer,
  previous_week_portions integer,
  weekly_goal_portions integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select (
      private.today_jakarta()
      - (extract(isodow from private.today_jakarta())::integer - 1)
    ) as week_start
  ),
  picked as (
    select
      (o.picked_up_at at time zone 'Asia/Jakarta')::date as day,
      o.quantity,
      (o.unit_normal_price - o.unit_discount_price)::bigint as unit_saved,
      l.canteen_id
    from public.orders o
    join public.listings l on l.id = o.listing_id
    where o.student_id = (select auth.uid()) and o.status = 'picked_up'
  ),
  days as (
    select (b.week_start + g)::date as day
    from bounds b, generate_series(0, 6) g
  ),
  week as (
    select
      coalesce(sum(p.quantity), 0)::integer as portions,
      coalesce(sum(p.unit_saved * p.quantity), 0)::bigint as rupiah_saved,
      count(distinct p.canteen_id)::integer as canteens
    from picked p, bounds b
    where p.day between b.week_start and b.week_start + 6
  ),
  previous as (
    select coalesce(sum(p.quantity), 0)::integer as portions
    from picked p, bounds b
    where p.day between b.week_start - 7 and b.week_start - 1
  )
  select
    d.day,
    coalesce(sum(p.quantity), 0)::integer,
    coalesce(sum(p.unit_saved * p.quantity), 0)::bigint,
    b.week_start,
    (b.week_start + 6)::date,
    w.portions,
    w.rupiah_saved,
    w.canteens,
    prev.portions,
    coalesce(
      (select pr.weekly_goal_portions from public.profiles pr where pr.id = (select auth.uid())),
      10
    )
  from days d
  cross join bounds b
  cross join week w
  cross join previous prev
  left join picked p on p.day = d.day
  group by d.day, b.week_start, w.portions, w.rupiah_saved, w.canteens, prev.portions
  order by d.day;
$$;

-- ---------------------------------------------------------------------------
-- Per-canteen all-time totals, biggest contribution first.
-- ---------------------------------------------------------------------------
create function public.get_my_impact_by_canteen()
returns table (
  canteen_id uuid,
  canteen_name text,
  portions_saved integer,
  rupiah_saved bigint,
  last_pickup_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    l.canteen_id,
    c.name,
    sum(o.quantity)::integer,
    sum((o.unit_normal_price - o.unit_discount_price)::bigint * o.quantity)::bigint,
    max(o.picked_up_at)
  from public.orders o
  join public.listings l on l.id = o.listing_id
  join public.canteens c on c.id = l.canteen_id
  where o.student_id = (select auth.uid()) and o.status = 'picked_up'
  group by l.canteen_id, c.name
  order by sum(o.quantity) desc, c.name;
$$;

-- ---------------------------------------------------------------------------
-- Recent rescues with the same snapshot context as Pesanan, newest first.
-- p_limit is clamped to 1..20 so the page cannot ask for an unbounded list.
-- ---------------------------------------------------------------------------
create function public.get_my_recent_rescues(p_limit integer default 5)
returns table (
  order_id uuid,
  listing_id uuid,
  listing_title text,
  canteen_id uuid,
  canteen_name text,
  canteen_location text,
  quantity integer,
  rupiah_saved bigint,
  picked_up_at timestamptz,
  photo_path text,
  category text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.id,
    o.listing_id,
    l.title,
    l.canteen_id,
    c.name,
    c.location,
    o.quantity,
    ((o.unit_normal_price - o.unit_discount_price)::bigint * o.quantity),
    o.picked_up_at,
    l.photo_path,
    m.category
  from public.orders o
  join public.listings l on l.id = o.listing_id
  join public.canteens c on c.id = l.canteen_id
  join public.menu_items m on m.id = l.menu_item_id
  where o.student_id = (select auth.uid()) and o.status = 'picked_up'
  order by o.picked_up_at desc
  limit least(greatest(coalesce(p_limit, 5), 1), 20);
$$;

-- ---------------------------------------------------------------------------
-- Campus totals for the card on Dampak: aggregates only, never a student id.
-- Available to every signed-in role because it is the same public campus number.
-- ---------------------------------------------------------------------------
create function public.get_campus_impact_summary()
returns table (
  portions_saved integer,
  rupiah_saved bigint,
  students integer,
  canteens integer,
  portions_30d integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with picked as (
    select
      o.student_id,
      o.quantity,
      (o.unit_normal_price - o.unit_discount_price)::bigint as unit_saved,
      o.picked_up_at,
      l.canteen_id
    from public.orders o
    join public.listings l on l.id = o.listing_id
    where o.status = 'picked_up'
  )
  select
    coalesce(sum(quantity), 0)::integer,
    coalesce(sum(unit_saved * quantity), 0)::bigint,
    count(distinct student_id)::integer,
    count(distinct canteen_id)::integer,
    coalesce(
      sum(quantity) filter (where picked_up_at >= now() - interval '30 days'),
      0
    )::integer
  from picked;
$$;

-- ---------------------------------------------------------------------------
-- Set the weekly goal. 3..21 portions a week; students only, never another profile.
-- ---------------------------------------------------------------------------
create function public.set_my_weekly_goal(p_portions integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_goal integer;
begin
  if p_portions is null or p_portions < 3 or p_portions > 21 then
    raise exception 'VALIDATION_ERROR';
  end if;

  update public.profiles p
     set weekly_goal_portions = p_portions
   where p.id = (select auth.uid()) and p.role = 'student'
  returning p.weekly_goal_portions into v_goal;

  if v_goal is null then
    raise exception 'NOT_ALLOWED';
  end if;

  return v_goal;
end;
$$;

revoke all on function public.get_my_impact_overview() from public, anon;
revoke all on function public.get_my_week_impact() from public, anon;
revoke all on function public.get_my_impact_by_canteen() from public, anon;
revoke all on function public.get_my_recent_rescues(integer) from public, anon;
revoke all on function public.get_campus_impact_summary() from public, anon;
revoke all on function public.set_my_weekly_goal(integer) from public, anon;
grant execute on function public.get_my_impact_overview() to authenticated;
grant execute on function public.get_my_week_impact() to authenticated;
grant execute on function public.get_my_impact_by_canteen() to authenticated;
grant execute on function public.get_my_recent_rescues(integer) to authenticated;
grant execute on function public.get_campus_impact_summary() to authenticated;
grant execute on function public.set_my_weekly_goal(integer) to authenticated;
