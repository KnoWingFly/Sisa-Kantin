-- Pesanan history keeps its context after a listing closes.
--
-- The screen used to read photo/category/location from `listings` under the student's RLS. Closed,
-- expired and canteen-deactivated listings are invisible there, so every finished order lost its
-- photo, its category icon and its canteen location. `get_my_orders` is already SECURITY DEFINER
-- and scoped to `auth.uid()`, so it is the right place to return a snapshot of the order context.
--
-- New columns: photo_path, category (menu item), canteen_id / canteen_location / canteen_active,
-- listing_status and quantity_available (for a later "order again" path). Behaviour, ordering and
-- the 100-row cap are unchanged.
drop function public.get_my_orders();
create function public.get_my_orders()
returns table (
  id uuid,
  listing_id uuid,
  listing_title text,
  canteen_name text,
  canteen_id uuid,
  canteen_location text,
  canteen_active boolean,
  pickup_deadline timestamptz,
  consume_by timestamptz,
  quantity integer,
  unit_normal_price integer,
  unit_discount_price integer,
  pickup_code text,
  status public.order_status,
  created_at timestamptz,
  picked_up_at timestamptz,
  photo_path text,
  category text,
  listing_status public.listing_status,
  quantity_available integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.listing_id, l.title, c.name, c.id, c.location, c.is_active,
         l.pickup_deadline, l.consume_by, o.quantity,
         o.unit_normal_price, o.unit_discount_price, o.pickup_code,
         case when o.status = 'reserved' and l.pickup_deadline <= now()
              then 'expired'::public.order_status else o.status end,
         o.created_at, o.picked_up_at,
         l.photo_path, m.category, l.status, l.quantity_available
  from public.orders o
  join public.listings l on l.id = o.listing_id
  join public.canteens c on c.id = l.canteen_id
  join public.menu_items m on m.id = l.menu_item_id
  where o.student_id = (select auth.uid())
  order by (o.status = 'reserved' and l.pickup_deadline > now()) desc, o.created_at desc
  limit 100;
$$;

revoke all on function public.get_my_orders() from public, anon;
grant execute on function public.get_my_orders() to authenticated;
