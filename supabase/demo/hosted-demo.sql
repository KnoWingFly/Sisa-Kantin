-- Demo data for a HOSTED Supabase project (run it yourself in Dashboard > SQL Editor).
--
-- Creates (or refreshes) the same demo world as the local seed:
--   Kantin A + B, 7 menu items, 28 days of simulated daily logs (labelled
--   "Data simulasi" in the app), 5 fresh simulated offers, and 5 accounts:
--     student1@demo.test, student2@demo.test   (student)
--     kantin-a@canteen.test -> Kantin A      (canteen)
--     kantin-b@canteen.test -> Kantin B      (canteen)
--     admin@demo.test                           (admin)
--
-- BEFORE RUNNING: replace the password on the line marked "CHANGE ME". Use a
-- password of your own (12+ characters), NOT the public local one. Anyone who
-- knows it can sign in to your deployed app as these accounts, including admin.
--
-- Safe to run again (e.g. before a demo): existing accounts get the password you
-- set, missing logs are added up to yesterday, the previous demo offers are closed
-- (their orders and impact stay) and 5 new offers start from now.
-- Everything runs in one block: if any check fails, nothing is changed.

do $$
declare
  v_password constant text := 'CHANGE-ME-to-your-own-password';  -- CHANGE ME
  v_canteen_a constant uuid := 'a0000000-0000-4000-8000-00000000000a';
  v_canteen_b constant uuid := 'b0000000-0000-4000-8000-00000000000b';
begin
  if v_password = 'CHANGE-ME-to-your-own-password' or v_password = 'DemoPass123!'
     or length(v_password) < 12 then
    raise exception 'Set v_password to your own password (12+ characters) first.';
  end if;

  -- Canteens and menus (left alone if they already exist).
  insert into public.canteens (id, name, location, login_id) values
    (v_canteen_a, 'Kantin A', 'Gedung A, Lantai 1', 'kantin-a'),
    (v_canteen_b, 'Kantin B', 'Gedung C, Lantai Dasar', 'kantin-b')
  on conflict (id) do nothing;

  insert into public.menu_items (id, canteen_id, name, normal_price, category) values
    ('a1000000-0000-4000-8000-000000000001', v_canteen_a, 'Nasi Ayam Geprek', 18000, 'Nasi'),
    ('a1000000-0000-4000-8000-000000000002', v_canteen_a, 'Nasi Goreng Spesial', 16000, 'Nasi'),
    ('a1000000-0000-4000-8000-000000000003', v_canteen_a, 'Mie Ayam', 15000, 'Mie'),
    ('a1000000-0000-4000-8000-000000000004', v_canteen_a, 'Gado-gado', 14000, 'Sayur'),
    ('b1000000-0000-4000-8000-000000000001', v_canteen_b, 'Nasi Rendang', 22000, 'Nasi'),
    ('b1000000-0000-4000-8000-000000000002', v_canteen_b, 'Soto Ayam', 17000, 'Kuah'),
    ('b1000000-0000-4000-8000-000000000003', v_canteen_b, 'Bakso Urat', 16000, 'Kuah')
  on conflict (id) do nothing;

  -- Accounts: create the missing ones (confirmed e-mail), then (re)set the password.
  -- Token columns must be '' (not null) for Supabase Auth.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select
    '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
    u.email, extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('display_name', u.display_name),
    now(), now(), '', '', '', ''
  from (values
    ('student1@demo.test', 'Budi (Demo)'),
    ('student2@demo.test', 'Sari (Demo)'),
    ('kantin-a@canteen.test', 'Staf Kantin A (Demo)'),
    ('kantin-b@canteen.test', 'Staf Kantin B (Demo)'),
    ('admin@demo.test', 'Admin (Demo)')
  ) as u (email, display_name)
  where not exists (select 1 from auth.users x where x.email = u.email);

  update auth.users
  set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      updated_at = now()
  where email in ('student1@demo.test', 'student2@demo.test', 'kantin-a@canteen.test',
                  'kantin-b@canteen.test', 'admin@demo.test');

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  )
  select gen_random_uuid(), u.id, u.id::text,
    jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
    'email', now(), now(), now()
  from auth.users u
  where (u.email like '%@demo.test' or u.email like '%@canteen.test')
    and not exists (
      select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email'
    );

  -- Canteens from an older run of this script: use the new names and ID logins, and demote the
  -- old staff accounts (a canteen has at most one login account).
  update public.canteens set name = 'Kantin A', login_id = 'kantin-a' where id = v_canteen_a;
  update public.canteens set name = 'Kantin B', login_id = 'kantin-b' where id = v_canteen_b;
  update public.profiles p set role = 'student', canteen_id = null
  from auth.users u
  where u.id = p.id and u.email in ('canteen.a@demo.test', 'canteen.b@demo.test');

  -- New users became students (trigger); assign the staff roles. Allowed here because
  -- the SQL Editor runs as a privileged role (the app's users cannot do this).
  update public.profiles p set role = 'canteen', canteen_id = v_canteen_a
  from auth.users u where u.id = p.id and u.email = 'kantin-a@canteen.test';
  update public.profiles p set role = 'canteen', canteen_id = v_canteen_b
  from auth.users u where u.id = p.id and u.email = 'kantin-b@canteen.test';
  update public.profiles p set role = 'admin', canteen_id = null
  from auth.users u where u.id = p.id and u.email = 'admin@demo.test';
  update public.profiles p set role = 'student', canteen_id = null
  from auth.users u where u.id = p.id and u.email in ('student1@demo.test', 'student2@demo.test');

  -- 28 days of simulated logs ending yesterday (Asia/Jakarta), same rule as the local
  -- seed. Days that already have a log (real or simulated) are kept as they are.
  insert into public.daily_logs (menu_item_id, log_date, produced, sold, is_simulated)
  select m.id, d.log_date, p.produced, p.produced - least(p.produced, p.leftover), true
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
  ) p
  where m.canteen_id in (v_canteen_a, v_canteen_b)
  on conflict (menu_item_id, log_date) do nothing;

  -- Fresh simulated offers. Earlier demo offers are closed first; their orders and
  -- the impact they produced stay.
  update public.listings
  set status = 'closed'
  where canteen_id in (v_canteen_a, v_canteen_b) and is_simulated and status = 'active';

  insert into public.listings (
    menu_item_id, canteen_id, title, description, quantity_total, quantity_available,
    discount_price, pickup_deadline, status, is_simulated
  ) values
    ('a1000000-0000-4000-8000-000000000001', v_canteen_a, 'Nasi Ayam Geprek',
     'Porsi sisa makan siang (data simulasi).', 8, 8, 10000, now() + interval '3 hours', 'active', true),
    ('a1000000-0000-4000-8000-000000000003', v_canteen_a, 'Mie Ayam',
     'Data simulasi.', 1, 1, 8000, now() + interval '90 minutes', 'active', true),
    ('a1000000-0000-4000-8000-000000000004', v_canteen_a, 'Gado-gado',
     'Data simulasi.', 5, 5, 7000, now() + interval '20 minutes', 'active', true),
    ('b1000000-0000-4000-8000-000000000001', v_canteen_b, 'Nasi Rendang',
     'Porsi sisa makan siang (data simulasi).', 6, 6, 13000, now() + interval '4 hours', 'active', true),
    ('b1000000-0000-4000-8000-000000000002', v_canteen_b, 'Soto Ayam',
     'Data simulasi.', 3, 3, 9000, now() + interval '2 hours', 'active', true);

  raise notice 'Demo data ready: 5 accounts, 2 canteens, 7 menu items, 5 offers.';
end;
$$;
