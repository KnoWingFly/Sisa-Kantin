-- RLS isolation between students, canteens and admins; role escalation is blocked.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

-- ---------------------------------------------------------------------------
-- Fixtures (as the migration owner). Distinct ids so they never clash with seed data.
-- ---------------------------------------------------------------------------
insert into public.canteens (id, name) values
  ('c0000000-0000-4000-8000-0000000000a1', 'Test Canteen A'),
  ('c0000000-0000-4000-8000-0000000000b1', 'Test Canteen B');

insert into auth.users (id, email, raw_user_meta_data) values
  ('d0000000-0000-4000-8000-000000000001', 'stu.a@rls.test', '{"display_name":"Stu A","role":"admin","canteen_id":"c0000000-0000-4000-8000-0000000000a1"}'),
  ('d0000000-0000-4000-8000-000000000002', 'stu.b@rls.test', '{"display_name":"Stu B"}'),
  ('d0000000-0000-4000-8000-000000000003', 'staff.a@rls.test', '{"display_name":"Staff A"}'),
  ('d0000000-0000-4000-8000-000000000004', 'staff.b@rls.test', '{"display_name":"Staff B"}'),
  ('d0000000-0000-4000-8000-000000000005', 'admin@rls.test', '{"display_name":"Admin"}');

update public.profiles set role = 'canteen', canteen_id = 'c0000000-0000-4000-8000-0000000000a1'
  where id = 'd0000000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'c0000000-0000-4000-8000-0000000000b1'
  where id = 'd0000000-0000-4000-8000-000000000004';
update public.profiles set role = 'admin' where id = 'd0000000-0000-4000-8000-000000000005';

insert into public.menu_items (id, canteen_id, name, normal_price) values
  ('e0000000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-0000000000a1', 'Item A', 20000),
  ('e0000000-0000-4000-8000-0000000000b1', 'c0000000-0000-4000-8000-0000000000b1', 'Item B', 20000);

insert into public.daily_logs (menu_item_id, log_date, produced, sold) values
  ('e0000000-0000-4000-8000-0000000000a1', '2026-01-05', 10, 7),
  ('e0000000-0000-4000-8000-0000000000b1', '2026-01-05', 12, 12);

insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status) values
  ('f0000000-0000-4000-8000-0000000000a1', 'e0000000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-0000000000a1', 'Active A', 5, 5, 10000, now() + interval '2 hours', 'active'),
  ('f0000000-0000-4000-8000-0000000000a2', 'e0000000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-0000000000a1', 'Draft A', 5, 5, 10000, now() + interval '2 hours', 'draft'),
  ('f0000000-0000-4000-8000-0000000000b1', 'e0000000-0000-4000-8000-0000000000b1', 'c0000000-0000-4000-8000-0000000000b1', 'Active B', 5, 5, 10000, now() + interval '2 hours', 'active');

insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code) values
  ('f0000000-0000-4000-8000-0000000000a1', 'd0000000-0000-4000-8000-000000000001', 1, 20000, 10000, 'AAAA2222'),
  ('f0000000-0000-4000-8000-0000000000b1', 'd0000000-0000-4000-8000-000000000002', 1, 20000, 10000, 'BBBB3333');

-- ---------------------------------------------------------------------------
-- Sign-up trigger
-- ---------------------------------------------------------------------------
select is(
  (select role::text from public.profiles where id = 'd0000000-0000-4000-8000-000000000001'),
  'student',
  'new users are students even if metadata claims another role'
);
select is(
  (select canteen_id from public.profiles where id = 'd0000000-0000-4000-8000-000000000001'),
  null,
  'canteen_id in sign-up metadata is ignored'
);
select is(
  (select display_name from public.profiles where id = 'd0000000-0000-4000-8000-000000000001'),
  'Stu A',
  'display name comes from metadata'
);

-- ---------------------------------------------------------------------------
-- Student A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  'select id from public.profiles',
  $$values ('d0000000-0000-4000-8000-000000000001'::uuid)$$,
  'a student sees only their own profile'
);
select results_eq(
  'select listing_id from public.orders',
  $$values ('f0000000-0000-4000-8000-0000000000a1'::uuid)$$,
  'a student sees only their own orders'
);
select is_empty('select 1 from public.daily_logs', 'a student cannot read daily logs');
select is_empty('select 1 from public.predictions', 'a student cannot read predictions');
select is_empty(
  $$select 1 from public.listings where id = 'f0000000-0000-4000-8000-0000000000a2'$$,
  'a student cannot see draft listings'
);
select ok(
  (select count(*) from public.listings where id in ('f0000000-0000-4000-8000-0000000000a1', 'f0000000-0000-4000-8000-0000000000b1')) = 2,
  'a student sees active listings from every canteen'
);

select throws_ok(
  $$update public.profiles set role = 'admin' where id = 'd0000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'a student cannot change their own role'
);
select throws_ok(
  $$update public.profiles set canteen_id = 'c0000000-0000-4000-8000-0000000000a1' where id = 'd0000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'a student cannot set their own canteen_id'
);
select lives_ok(
  $$update public.profiles set display_name = 'Stu A2', preferred_language = 'en' where id = 'd0000000-0000-4000-8000-000000000001'$$,
  'a student can update their display name and language'
);
update public.profiles set display_name = 'Hacked' where id = 'd0000000-0000-4000-8000-000000000002';

select throws_ok(
  $$insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code)
    values ('f0000000-0000-4000-8000-0000000000a1', 'd0000000-0000-4000-8000-000000000001', 1, 20000, 1, 'CCCC4444')$$,
  '42501',
  null,
  'a student cannot insert orders directly'
);
select throws_ok(
  $$update public.listings set quantity_available = 0 where id = 'f0000000-0000-4000-8000-0000000000a1'$$,
  '42501',
  null,
  'a student cannot modify listings'
);
select throws_ok(
  $$insert into public.menu_items (canteen_id, name, normal_price) values ('c0000000-0000-4000-8000-0000000000a1', 'X', 1000)$$,
  '42501',
  null,
  'a student cannot create menu items'
);
select throws_ok(
  $$insert into public.daily_logs (menu_item_id, log_date, produced, sold) values ('e0000000-0000-4000-8000-0000000000a1', '2026-01-06', 1, 1)$$,
  '42501',
  null,
  'a student cannot write daily logs'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'c0000000-0000-4000-8000-0000000000a1/x.jpg')$$,
  '42501',
  null,
  'a student cannot upload listing photos'
);

reset role;
select is(
  (select display_name from public.profiles where id = 'd0000000-0000-4000-8000-000000000002'),
  'Stu B',
  'a student cannot rename another student'
);
select is(
  (select display_name from public.profiles where id = 'd0000000-0000-4000-8000-000000000001'),
  'Stu A2',
  'own profile update was applied'
);

-- Defence in depth: even with column privileges, the trigger blocks role changes.
grant update (role) on public.profiles to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$update public.profiles set role = 'admin' where id = 'd0000000-0000-4000-8000-000000000001'$$,
  '42501',
  'NOT_ALLOWED',
  'the privilege trigger blocks role changes by API users'
);
reset role;
revoke update (role) on public.profiles from authenticated;

-- ---------------------------------------------------------------------------
-- Canteen A staff
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-4000-8000-000000000003","role":"authenticated"}';

select results_eq(
  'select m.canteen_id from public.daily_logs d join public.menu_items m on m.id = d.menu_item_id where m.canteen_id in (''c0000000-0000-4000-8000-0000000000a1'', ''c0000000-0000-4000-8000-0000000000b1'')',
  $$values ('c0000000-0000-4000-8000-0000000000a1'::uuid)$$,
  'canteen A sees only its own daily logs'
);
select results_eq(
  'select listing_id from public.orders',
  $$values ('f0000000-0000-4000-8000-0000000000a1'::uuid)$$,
  'canteen A sees only orders on its own listings'
);
select ok(
  (select count(*) from public.listings where id = 'f0000000-0000-4000-8000-0000000000a2') = 1,
  'canteen A sees its own draft listing'
);
select throws_ok(
  $$insert into public.menu_items (canteen_id, name, normal_price) values ('c0000000-0000-4000-8000-0000000000b1', 'Spoof', 1000)$$,
  '42501',
  null,
  'canteen A cannot create menu items for canteen B'
);
select lives_ok(
  $$insert into public.menu_items (canteen_id, name, normal_price) values ('c0000000-0000-4000-8000-0000000000a1', 'New A', 1000)$$,
  'canteen A can create its own menu items'
);
update public.menu_items set name = 'Hijacked' where id = 'e0000000-0000-4000-8000-0000000000b1';
select throws_ok(
  $$insert into public.daily_logs (menu_item_id, log_date, produced, sold) values ('e0000000-0000-4000-8000-0000000000b1', '2026-01-07', 3, 1)$$,
  '42501',
  null,
  'canteen A cannot write daily logs for canteen B items'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'c0000000-0000-4000-8000-0000000000a1/ok.jpg')$$,
  'canteen A can upload into its own folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'c0000000-0000-4000-8000-0000000000b1/spoof.jpg')$$,
  '42501',
  null,
  'canteen A cannot upload into canteen B folder'
);
select throws_ok(
  $$update public.profiles set role = 'admin' where id = 'd0000000-0000-4000-8000-000000000003'$$,
  '42501',
  null,
  'canteen staff cannot change their own role'
);

reset role;
select is(
  (select name from public.menu_items where id = 'e0000000-0000-4000-8000-0000000000b1'),
  'Item B',
  'canteen A cannot rename canteen B menu items'
);

-- ---------------------------------------------------------------------------
-- Admin and anon
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-4000-8000-000000000005","role":"authenticated"}';
select ok(
  (select count(*) from public.orders where listing_id in ('f0000000-0000-4000-8000-0000000000a1', 'f0000000-0000-4000-8000-0000000000b1')) = 2,
  'admin sees orders from every canteen'
);
select ok(
  (select count(*) from public.profiles where id::text like 'd0000000-%') = 5,
  'admin sees every profile'
);
reset role;

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok('select 1 from public.listings', '42501', null, 'anon cannot read listings');
select throws_ok('select 1 from public.profiles', '42501', null, 'anon cannot read profiles');
reset role;

select is(
  (select public from storage.buckets where id = 'listing-photos'),
  false,
  'listing-photos bucket is private'
);

select * from finish();
rollback;
