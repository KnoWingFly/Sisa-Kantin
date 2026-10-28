-- LOCAL DEVELOPMENT SEED ONLY. Never run against a hosted project.
-- Demo accounts (password for all: DemoPass123!):
--   student1@demo.test, student2@demo.test   (student)
--   canteen.a@demo.test -> Kantin Demo A      (canteen)
--   canteen.b@demo.test -> Kantin Demo B      (canteen)
--   admin@demo.test                           (admin)
-- All daily_logs below are simulated and flagged is_simulated = true.

insert into public.canteens (id, name, location) values
  ('a0000000-0000-4000-8000-00000000000a', 'Kantin Demo A', 'Gedung A, Lantai 1'),
  ('b0000000-0000-4000-8000-00000000000b', 'Kantin Demo B', 'Gedung C, Lantai Dasar');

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
  ('11111111-1111-4111-8111-111111111111'::uuid, 'student1@demo.test', 'Budi (Demo)'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'student2@demo.test', 'Sari (Demo)'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'canteen.a@demo.test', 'Staf Kantin A (Demo)'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'canteen.b@demo.test', 'Staf Kantin B (Demo)'),
  ('55555555-5555-4555-8555-555555555555'::uuid, 'admin@demo.test', 'Admin (Demo)')
) as u (id, email, display_name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%@demo.test';

-- Profiles were created as students by the trigger; assign staff roles (seed runs as a privileged role).
update public.profiles set role = 'canteen', canteen_id = 'a0000000-0000-4000-8000-00000000000a'
  where id = '33333333-3333-4333-8333-333333333333';
update public.profiles set role = 'canteen', canteen_id = 'b0000000-0000-4000-8000-00000000000b'
  where id = '44444444-4444-4444-8444-444444444444';
update public.profiles set role = 'admin'
  where id = '55555555-5555-4555-8555-555555555555';

insert into public.menu_items (id, canteen_id, name, normal_price, category) values
  ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'Nasi Ayam Geprek', 18000, 'Nasi'),
  ('a1000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a', 'Nasi Goreng Spesial', 16000, 'Nasi'),
  ('a1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-00000000000a', 'Mie Ayam', 15000, 'Mie'),
  ('a1000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-00000000000a', 'Gado-gado', 14000, 'Sayur'),
  ('b1000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-00000000000b', 'Nasi Rendang', 22000, 'Nasi'),
  ('b1000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-00000000000b', 'Soto Ayam', 17000, 'Kuah'),
  ('b1000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-00000000000b', 'Bakso Urat', 16000, 'Kuah');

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
