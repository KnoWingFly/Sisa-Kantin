-- Follow-up 2d: admin sales show two kinds of sales per canteen and per menu.
-- * Regular sales: from the canteen's daily logs (Catatan produksi), sold x the menu's normal price.
--   A canteen with no logs in the period reports has_logs = false (the app says "no logs yet"),
--   never a zero that looks like a real figure.
-- * Rescue sales: picked-up orders at their price snapshot (unchanged from follow-up 2).
-- Logged revenue uses the menu item's current normal price: daily logs keep no price snapshot.
-- Same signature and error codes as before; the jsonb gains fields.

create or replace function public.admin_canteen_sales(p_canteen_id uuid default null, p_period text default '30d')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz;
  v_since_date date;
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
  v_since_date := case when p_period = 'all' then '-infinity'::date
                       else (v_since at time zone 'Asia/Jakarta')::date + 1 end;

  with picked as (
    select o.quantity, o.quantity::bigint * o.unit_discount_price as revenue,
           l.canteen_id, l.menu_item_id
    from public.orders o join public.listings l on l.id = o.listing_id
    where o.status = 'picked_up' and o.picked_up_at >= v_since
  ), logged as (
    select dl.sold as quantity, dl.sold::bigint * m.normal_price as revenue,
           m.canteen_id, dl.menu_item_id
    from public.daily_logs dl join public.menu_items m on m.id = dl.menu_item_id
    where dl.log_date >= v_since_date
  ), per_canteen as (
    select c.id, c.name, c.is_active,
      coalesce((select sum(p.revenue) from picked p where p.canteen_id = c.id), 0)::bigint as revenue,
      coalesce((select sum(p.quantity) from picked p where p.canteen_id = c.id), 0)::integer as portions,
      (select count(*) from picked p where p.canteen_id = c.id)::integer as orders,
      exists (select 1 from logged g where g.canteen_id = c.id) as has_logs,
      coalesce((select sum(g.revenue) from logged g where g.canteen_id = c.id), 0)::bigint as logged_revenue,
      coalesce((select sum(g.quantity) from logged g where g.canteen_id = c.id), 0)::integer as logged_portions
    from public.canteens c
  ), scoped_picked as (
    select * from picked where p_canteen_id is null or canteen_id = p_canteen_id
  ), scoped_logged as (
    select * from logged where p_canteen_id is null or canteen_id = p_canteen_id
  ), per_menu as (
    select s.menu_item_id, m.name, c.name as canteen_name,
      sum(s.quantity)::integer as portions, sum(s.revenue)::bigint as revenue
    from scoped_picked s
    join public.menu_items m on m.id = s.menu_item_id
    join public.canteens c on c.id = s.canteen_id
    group by s.menu_item_id, m.name, c.name
  ), per_menu_all as (
    select u.menu_item_id, m.name, c.name as canteen_name,
      sum(u.logged_portions)::integer as logged_portions,
      sum(u.logged_revenue)::bigint as logged_revenue,
      sum(u.rescued_portions)::integer as rescued_portions,
      sum(u.rescued_revenue)::bigint as rescued_revenue
    from (
      select menu_item_id, canteen_id, quantity as logged_portions, revenue as logged_revenue,
             0 as rescued_portions, 0::bigint as rescued_revenue
      from scoped_logged
      union all
      select menu_item_id, canteen_id, 0, 0::bigint, quantity, revenue from scoped_picked
    ) u
    join public.menu_items m on m.id = u.menu_item_id
    join public.canteens c on c.id = u.canteen_id
    group by u.menu_item_id, m.name, c.name
  ), totals as (
    select coalesce(sum(portions), 0) as portions from per_menu
  ), totals_all as (
    select coalesce(sum(logged_portions + rescued_portions), 0) as portions from per_menu_all
  )
  select jsonb_build_object(
    'canteens', coalesce((select jsonb_agg(jsonb_build_object(
        'canteen_id', pc.id, 'name', pc.name, 'is_active', pc.is_active,
        'revenue', pc.revenue, 'portions', pc.portions, 'orders', pc.orders,
        'has_logs', pc.has_logs, 'logged_revenue', pc.logged_revenue,
        'logged_portions', pc.logged_portions)
        order by pc.logged_revenue + pc.revenue desc, pc.name) from per_canteen pc), '[]'::jsonb),
    'top_menus', coalesce((select jsonb_agg(jsonb_build_object(
        'menu_item_id', t.menu_item_id, 'name', t.name, 'canteen', t.canteen_name,
        'portions', t.portions, 'revenue', t.revenue,
        'share', case when tot.portions > 0 then round(t.portions::numeric / tot.portions, 4) else 0 end)
        order by t.portions desc, t.revenue desc, t.name)
      from (select * from per_menu order by portions desc, revenue desc, name limit 10) t, totals tot),
      '[]'::jsonb),
    'top_menus_all', coalesce((select jsonb_agg(jsonb_build_object(
        'menu_item_id', a.menu_item_id, 'name', a.name, 'canteen', a.canteen_name,
        'portions', a.logged_portions + a.rescued_portions,
        'revenue', a.logged_revenue + a.rescued_revenue,
        'logged_portions', a.logged_portions, 'rescued_portions', a.rescued_portions,
        'share', case when ta.portions > 0
          then round((a.logged_portions + a.rescued_portions)::numeric / ta.portions, 4) else 0 end)
        order by a.logged_portions + a.rescued_portions desc, a.name)
      from (select * from per_menu_all
            order by logged_portions + rescued_portions desc, name limit 10) a, totals_all ta),
      '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.admin_canteen_sales(uuid, text) from public, anon;
grant execute on function public.admin_canteen_sales(uuid, text) to authenticated;
