-- SIMULATED canteens for demoing Beranda search and paging (follow-up 3).
-- Loaded after seed.sql by `supabase db reset` (config.toml [db.seed] sql_paths). It can also be
-- run by hand in the hosted SQL Editor after the follow-up 3 migration: it creates no accounts and
-- is safe to run again (fixed ids, existing rows are left alone; an open offer is only added to a
-- canteen that has none).
--
-- 52 canteens "Kantin Simulasi 01" .. "Kantin Simulasi 52", all is_simulated = true (the app shows
-- the "Data simulasi" badge), 4 menus each, and a simulated offer at every fourth canteen.
-- They have no login account. Real demo canteens (Kantin A to D) are not touched.

insert into public.canteens (id, name, location, login_id, is_active, is_simulated)
select md5('sim-canteen-' || n)::uuid,
       'Kantin Simulasi ' || lpad(n::text, 2, '0'),
       'Area simulasi ' || lpad(n::text, 2, '0'),
       'sim-kantin-' || lpad(n::text, 2, '0'),
       true,
       true
from generate_series(1, 52) as n
on conflict (id) do nothing;

-- Menus rotate through a fixed list so searches like "nasi" or "mie" hit many canteens.
insert into public.menu_items (id, canteen_id, name, normal_price, category)
select md5('sim-menu-' || n || '-' || k)::uuid,
       md5('sim-canteen-' || n)::uuid,
       d.name,
       d.price,
       d.category
from generate_series(1, 52) as n
cross join generate_series(0, 3) as k
join (values
  (0, 'Nasi Goreng', 16000, 'Nasi'),
  (1, 'Nasi Uduk', 14000, 'Nasi'),
  (2, 'Mie Goreng', 15000, 'Mie'),
  (3, 'Mie Kuah', 15000, 'Mie'),
  (4, 'Sayur Lodeh', 12000, 'Sayur'),
  (5, 'Capcay', 14000, 'Sayur'),
  (6, 'Es Teh', 5000, 'Minuman'),
  (7, 'Kopi Susu', 9000, 'Minuman'),
  (8, 'Tahu Isi', 6000, 'Camilan'),
  (9, 'Pisang Goreng', 7000, 'Camilan'),
  (10, 'Nasi Kuning', 15000, 'Nasi')
) as d (ord, name, price, category) on d.ord = (n * 3 + k) % 11
on conflict (id) do nothing;

-- One simulated offer at every fourth canteen (on its first menu), so ordering by "has an open
-- penawaran" is visible. Deadlines are relative to the time this runs.
insert into public.listings (
  menu_item_id, canteen_id, title, description, quantity_total, quantity_available,
  discount_price, pickup_deadline, status, is_simulated
)
select m.id, m.canteen_id, m.name, 'Data simulasi.', 4, 4,
       (m.normal_price * 6 / 10), now() + make_interval(hours => 2 + n % 3), 'active', true
from generate_series(4, 52, 4) as n
join public.menu_items m on m.id = md5('sim-menu-' || n || '-0')::uuid
where not exists (
  select 1 from public.listings l
  where l.canteen_id = m.canteen_id and l.status = 'active' and l.pickup_deadline > now()
);
