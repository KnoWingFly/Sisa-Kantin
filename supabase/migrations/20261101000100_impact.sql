-- Phase 5: impact figures from picked-up orders and their price snapshots.
-- portions saved = sum(quantity); rupiah saved = sum((normal - discount) * quantity).
-- Both functions are SECURITY INVOKER: they read orders under the caller's RLS.

create function public.get_my_impact()
returns table (portions_saved integer, rupiah_saved bigint, picked_up_orders integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(o.quantity), 0)::integer,
    coalesce(sum((o.unit_normal_price - o.unit_discount_price)::bigint * o.quantity), 0)::bigint,
    count(*)::integer
  from public.orders o
  where o.student_id = (select auth.uid()) and o.status = 'picked_up';
$$;

create function public.get_campus_impact()
returns table (
  canteen_id uuid,
  canteen_name text,
  portions_saved integer,
  rupiah_saved bigint,
  picked_up_orders integer
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  -- RLS would only narrow the rows for other roles; refuse them explicitly instead.
  if not private.is_admin() then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select
    c.id,
    c.name,
    coalesce(sum(o.quantity), 0)::integer,
    coalesce(sum((o.unit_normal_price - o.unit_discount_price)::bigint * o.quantity), 0)::bigint,
    count(o.id)::integer
  from public.canteens c
  left join public.listings l on l.canteen_id = c.id
  left join public.orders o on o.listing_id = l.id and o.status = 'picked_up'
  group by c.id, c.name
  order by c.name;
end;
$$;

revoke all on function public.get_my_impact() from public, anon;
revoke all on function public.get_campus_impact() from public, anon;
grant execute on function public.get_my_impact() to authenticated;
grant execute on function public.get_campus_impact() to authenticated;
