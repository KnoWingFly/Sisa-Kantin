-- LOCAL DEVELOPMENT SEED ONLY. Never run against a hosted project.
-- Demo accounts (password for all: DemoPass123!):
--   student1@demo.test ("Mahasiswa Demo"), student2@demo.test   (student)
--   ID login kantin-a / kantin-b / kantin-c / kantin-d -> Kantin A / B / C / D   (canteen)
--     (internal email = ID login + @canteen.test; Kantin D is inactive and its login is banned)
--   admin@demo.test ("Admin UMN")                               (admin)
-- All daily_logs below are simulated and flagged is_simulated = true.

insert into public.canteens (id, name, location, login_id, is_active) values
  ('a0000000-0000-4000-8000-00000000000a', 'Kantin A', 'Gedung A, Lantai 1', 'kantin-a', true),
  ('b0000000-0000-4000-8000-00000000000b', 'Kantin B', 'Gedung C, Lantai Dasar', 'kantin-b', true),
  ('c0000000-0000-4000-8000-00000000000c', 'Kantin C', 'Gedung B, Lantai 2', 'kantin-c', true),
  ('d0000000-0000-4000-8000-00000000000d', 'Kantin D', 'Gedung D, Lantai 1', 'kantin-d', false);

-- Auth users. Token columns must be '' (not null) for GoTrue.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('DemoPass123!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', u.display_name),
  now(), now(), '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'student1@demo.test', 'Mahasiswa Demo'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'student2@demo.test', 'Mahasiswa Demo 2'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'kantin-a@canteen.test', 'Kantin A'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'kantin-b@canteen.test', 'Kantin B'),
  ('66666666-6666-4666-8666-666666666666'::uuid, 'kantin-c@canteen.test', 'Kantin C'),
  ('77777777-7777-4777-8777-777777777777'::uuid, 'kantin-d@canteen.test', 'Kantin D'),
  ('55555555-5555-4555-8555-555555555555'::uuid, 'admin@demo.test', 'Admin UMN')
) as u (id, email, display_name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%@demo.test' or u.email like '%@canteen.test';

-- Profiles were created as students by the trigger; assign staff roles (seed runs as a privileged role).
update public.profiles set role = 'canteen', canteen_id = 'a0000000-0000-4000-8000-00000000000a'
  where id = '33333333-3333-4333-8333-333333333333';
update public.profiles set role = 'canteen', canteen_id = 'b0000000-0000-4000-8000-00000000000b'
  where id = '44444444-4444-4444-8444-444444444444';
update public.profiles set role = 'canteen', canteen_id = 'c0000000-0000-4000-8000-00000000000c'
  where id = '66666666-6666-4666-8666-666666666666';
update public.profiles set role = 'canteen', canteen_id = 'd0000000-0000-4000-8000-00000000000d'
  where id = '77777777-7777-4777-8777-777777777777';
-- Kantin D is inactive: its login is banned the same way the admin-set-canteen-active function does.
update auth.users set banned_until = now() + interval '100 years'
  where id = '77777777-7777-4777-8777-777777777777';
update public.profiles set role = 'admin'
  where id = '55555555-5555-4555-8555-555555555555';

insert into public.menu_items (id, canteen_id, name, normal_price, category) values
  ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'Nasi Ayam Geprek', 18000, 'Nasi'),
  ('a1000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a', 'Nasi Goreng Spesial', 16000, 'Nasi'),
  ('a1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-00000000000a', 'Mie Ayam', 15000, 'Mie'),
  ('a1000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-00000000000a', 'Gado-gado', 14000, 'Sayur'),
  ('b1000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-00000000000b', 'Nasi Rendang', 22000, 'Nasi'),
  ('b1000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-00000000000b', 'Soto Ayam', 17000, 'Kuah'),
  ('b1000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-00000000000b', 'Bakso Urat', 16000, 'Kuah'),
  ('c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c', 'Nasi Campur', 20000, 'Nasi'),
  ('c1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-00000000000c', 'Ayam Bakar', 22000, 'Nasi'),
  ('c1000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-00000000000c', 'Sayur Asem', 12000, 'Sayur'),
  ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-00000000000d', 'Bakmi Goreng', 17000, 'Mie'),
  ('d1000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-00000000000d', 'Es Teh Manis', 5000, 'Minuman'),
  ('d1000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-00000000000d', 'Pisang Goreng', 8000, 'Camilan');

-- 28 days of simulated logs ending yesterday (Asia/Jakarta). Deterministic: no random().
-- Fridays have more leftover to give the predictor a visible weekday pattern.
insert into public.daily_logs (menu_item_id, log_date, produced, sold, is_simulated)
select
  m.id,
  d.log_date,
  p.produced,
  p.produced - least(p.produced, p.leftover),
  true
from public.menu_items m
cross join lateral (
  select ((now() at time zone 'Asia/Jakarta')::date - g) as log_date
  from generate_series(1, 28) as g
) d
cross join lateral (
  select
    30 + (abs(hashtext(m.id::text)) % 11) as produced,
    (abs(hashtext(m.id::text || d.log_date::text)) % 6)
      + case when extract(isodow from d.log_date) = 5 then 5 else 0 end as leftover
) p;

-- Active simulated listings (Phase 2). Deadlines are relative to the reset time.
insert into public.listings (
  id, menu_item_id, canteen_id, title, description, quantity_total, quantity_available,
  discount_price, pickup_deadline, status, is_simulated
) values
  ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a',
   'Nasi Ayam Geprek', 'Porsi sisa makan siang (data simulasi).', 8, 8, 10000, now() + interval '3 hours', 'active', true),
  ('a2000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-00000000000a',
   'Mie Ayam', 'Data simulasi.', 1, 1, 8000, now() + interval '90 minutes', 'active', true),
  ('a2000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-00000000000a',
   'Gado-gado', 'Data simulasi.', 5, 5, 7000, now() + interval '20 minutes', 'active', true),
  ('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-00000000000b',
   'Nasi Rendang', 'Porsi sisa makan siang (data simulasi).', 6, 6, 13000, now() + interval '4 hours', 'active', true),
  ('b2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-00000000000b',
   'Soto Ayam', 'Data simulasi.', 3, 3, 9000, now() + interval '2 hours', 'active', true);

-- Kantin C has one active simulated offer. Kantin D is inactive: no active offers.
insert into public.listings (
  id, menu_item_id, canteen_id, title, description, quantity_total, quantity_available,
  discount_price, pickup_deadline, status, is_simulated
) values
  ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-00000000000c',
   'Nasi Campur', 'Data simulasi.', 5, 5, 12000, now() + interval '2 hours', 'active', true);

-- History for the impact screens: expired offers from the last six days, each with picked-up
-- orders (simulated listings). Deterministic, no random(). Kantin D has one older offer too.
do $$
declare
  r record;
  v_listing uuid;
  v_created timestamptz;
begin
  for r in
    select m.id as item_id, m.canteen_id, m.name, m.normal_price, d.n
    from public.menu_items m
    join public.canteens c on c.id = m.canteen_id
    cross join generate_series(1, 6) as d (n)
    where m.id in (
      'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002',
      'b1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001',
      'c1000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000001'
    )
      and (c.id <> 'd0000000-0000-4000-8000-00000000000d' or d.n = 4)
      and (abs(hashtext(m.id::text || d.n::text)) % 3) <> 0
  loop
    v_created := now() - (r.n || ' days')::interval;
    insert into public.listings (
      menu_item_id, canteen_id, title, description, quantity_total, quantity_available,
      discount_price, pickup_deadline, status, is_simulated, created_at
    ) values (
      r.item_id, r.canteen_id, r.name, 'Data simulasi.', 6, 2,
      (r.normal_price * 6 / 10 / 500) * 500, v_created + interval '3 hours', 'expired', true, v_created
    ) returning id into v_listing;

    insert into public.orders (
      listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code,
      status, created_at, picked_up_at
    )
    select v_listing, s.id, s.qty, r.normal_price, (r.normal_price * 6 / 10 / 500) * 500,
           private.generate_pickup_code(), 'picked_up', v_created + interval '30 minutes',
           v_created + interval '90 minutes'
    from (values
      ('11111111-1111-4111-8111-111111111111'::uuid, 1 + (abs(hashtext(r.item_id::text || r.n::text)) % 3)),
      ('22222222-2222-4222-8222-222222222222'::uuid, 1 + (abs(hashtext(r.item_id::text || 'x' || r.n::text)) % 2))
    ) as s (id, qty);
  end loop;
end;
$$;
