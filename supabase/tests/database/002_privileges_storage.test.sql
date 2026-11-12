-- Privilege hardening, storage read isolation, pickup-code secrecy, price and name invariants.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

-- Fixtures
insert into public.canteens (id, name) values
  ('c1000000-0000-4000-8000-0000000000a1', 'Priv Canteen A'),
  ('c1000000-0000-4000-8000-0000000000b1', 'Priv Canteen B'),
  ('c1000000-0000-4000-8000-0000000000c1', 'Priv Canteen C');

insert into auth.users (id, email, raw_user_meta_data) values
  ('d1000000-0000-4000-8000-000000000001', 'stu@priv.test', jsonb_build_object('display_name', E'\t‮evilName  ')),
  ('d1000000-0000-4000-8000-000000000003', 'staff.a@priv.test', '{"display_name":"Staff A"}'),
  ('d1000000-0000-4000-8000-000000000004', 'staff.b@priv.test', '{"display_name":"Staff B"}'),
  ('d1000000-0000-4000-8000-000000000005', 'admin@priv.test', '{"display_name":"Admin"}');
update public.profiles set role = 'canteen', canteen_id = 'c1000000-0000-4000-8000-0000000000a1'
  where id = 'd1000000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'c1000000-0000-4000-8000-0000000000b1'
  where id = 'd1000000-0000-4000-8000-000000000004';
update public.profiles set role = 'admin' where id = 'd1000000-0000-4000-8000-000000000005';

insert into public.menu_items (id, canteen_id, name, normal_price) values
  ('e1000000-0000-4000-8000-0000000000a1', 'c1000000-0000-4000-8000-0000000000a1', 'Item A', 20000),
  ('e1000000-0000-4000-8000-0000000000b1', 'c1000000-0000-4000-8000-0000000000b1', 'Item B', 20000),
  ('e1000000-0000-4000-8000-0000000000c1', 'c1000000-0000-4000-8000-0000000000c1', 'Item C', 20000);

insert into public.daily_logs (menu_item_id, log_date, produced, sold) values
  ('e1000000-0000-4000-8000-0000000000a1', '2026-02-02', 10, 5);

insert into storage.objects (bucket_id, name) values
  ('listing-photos', 'c1000000-0000-4000-8000-0000000000a1/active.jpg'),
  ('listing-photos', 'c1000000-0000-4000-8000-0000000000a1/draft.jpg'),
  ('listing-photos', 'c1000000-0000-4000-8000-0000000000a1/unlisted.jpg'),
  ('listing-photos', 'c1000000-0000-4000-8000-0000000000c1/ordered.jpg'),
  ('listing-photos', 'c1000000-0000-4000-8000-0000000000c1/unordered.jpg');

insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status, photo_path) values
  ('f1000000-0000-4000-8000-0000000000a1', 'e1000000-0000-4000-8000-0000000000a1', 'c1000000-0000-4000-8000-0000000000a1', 'Active A', 3, 3, 12000, now() + interval '1 hour', 'active', 'c1000000-0000-4000-8000-0000000000a1/active.jpg'),
  ('f1000000-0000-4000-8000-0000000000a2', 'e1000000-0000-4000-8000-0000000000a1', 'c1000000-0000-4000-8000-0000000000a1', 'Draft A', 3, 3, 12000, now() + interval '1 hour', 'draft', 'c1000000-0000-4000-8000-0000000000a1/draft.jpg'),
  ('f1000000-0000-4000-8000-0000000000c1', 'e1000000-0000-4000-8000-0000000000c1', 'c1000000-0000-4000-8000-0000000000c1', 'Closed ordered', 2, 2, 12000, now() + interval '1 hour', 'closed', 'c1000000-0000-4000-8000-0000000000c1/ordered.jpg'),
  ('f1000000-0000-4000-8000-0000000000c2', 'e1000000-0000-4000-8000-0000000000c1', 'c1000000-0000-4000-8000-0000000000c1', 'Closed unordered', 2, 2, 12000, now() + interval '1 hour', 'closed', 'c1000000-0000-4000-8000-0000000000c1/unordered.jpg');

insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code) values
  ('f1000000-0000-4000-8000-0000000000a1', 'd1000000-0000-4000-8000-000000000001', 1, 20000, 12000, 'PRVC2345'),
  ('f1000000-0000-4000-8000-0000000000c1', 'd1000000-0000-4000-8000-000000000001', 1, 20000, 12000, 'PRVC3456');

-- ---------------------------------------------------------------------------
-- Privileges (as owner)
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('anon', c.oid, 'INSERT')
          or has_table_privilege('anon', c.oid, 'UPDATE') or has_table_privilege('anon', c.oid, 'DELETE'))),
  0,
  'anon has no privileges on any public table'
);
select is(
  (select count(*)::int from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (has_table_privilege('authenticated', c.oid, 'TRUNCATE')
          or has_table_privilege('authenticated', c.oid, 'TRIGGER')
          or has_table_privilege('authenticated', c.oid, 'REFERENCES')
          or has_table_privilege('authenticated', c.oid, 'MAINTAIN'))),
  0,
  'authenticated has no TRUNCATE/TRIGGER/REFERENCES/MAINTAIN on public tables'
);
select is(
  (select count(*)::int from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
     and (has_sequence_privilege('anon', c.oid, 'USAGE') or has_sequence_privilege('authenticated', c.oid, 'USAGE')
          or has_sequence_privilege('anon', c.oid, 'UPDATE') or has_sequence_privilege('authenticated', c.oid, 'UPDATE'))),
  0,
  'API roles have no sequence privileges'
);
select is(
  (select count(*)::int from pg_proc p
   where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
     and has_function_privilege('anon', p.oid, 'EXECUTE')),
  0,
  'anon cannot execute any public or private function'
);

-- New objects do not inherit API grants (default privileges).
create table public._priv_probe (id int);
create function public._priv_probe_fn() returns int language sql as 'select 1';
select ok(not has_table_privilege('anon', 'public._priv_probe', 'SELECT'), 'new tables are not granted to anon');
select ok(not has_table_privilege('authenticated', 'public._priv_probe', 'TRUNCATE'), 'new tables do not grant TRUNCATE to authenticated');
select ok(not has_function_privilege('anon', 'public._priv_probe_fn()', 'EXECUTE'), 'new functions are not executable by anon');
select ok(not has_function_privilege('authenticated', 'public._priv_probe_fn()', 'EXECUTE'), 'new functions need an explicit grant for authenticated');
drop function public._priv_probe_fn();
drop table public._priv_probe;

-- ---------------------------------------------------------------------------
-- Display name sanitising and constraints
-- ---------------------------------------------------------------------------
select is(
  (select display_name from public.profiles where id = 'd1000000-0000-4000-8000-000000000001'),
  'evilName',
  'sign-up strips control and bidi characters and trims the name'
);

-- ---------------------------------------------------------------------------
-- Photo path must stay in the listing canteen folder
-- ---------------------------------------------------------------------------
select throws_ok(
  $$insert into public.listings (menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, photo_path)
    values ('e1000000-0000-4000-8000-0000000000b1', 'c1000000-0000-4000-8000-0000000000b1', 'Spoof', 1, 1, 1000, now() + interval '1 hour', 'c1000000-0000-4000-8000-0000000000a1/unlisted.jpg')$$,
  '23514',
  null,
  'a listing cannot point at another canteen''s photo'
);
select throws_ok(
  $$insert into public.listings (menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, photo_path)
    values ('e1000000-0000-4000-8000-0000000000b1', 'c1000000-0000-4000-8000-0000000000b1', 'Traversal', 1, 1, 1000, now() + interval '1 hour', 'c1000000-0000-4000-8000-0000000000b1/../x.jpg')$$,
  '23514',
  null,
  'photo paths with traversal segments are rejected'
);

-- ---------------------------------------------------------------------------
-- Student
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1000000-0000-4000-8000-000000000001","role":"authenticated"}';

select throws_ok('select pickup_code from public.orders', '42501', null, 'pickup_code is not selectable through the API (Phase 2 RPC returns it to the owner)');
select ok(
  (select count(*) from storage.objects where name = 'c1000000-0000-4000-8000-0000000000a1/active.jpg') = 1,
  'a student can read the photo of an active listing'
);
select ok(
  (select count(*) from storage.objects where name = 'c1000000-0000-4000-8000-0000000000c1/ordered.jpg') = 1,
  'a student reads the photo of a listing they ordered after it closes'
);
select is_empty(
  $$select 1 from storage.objects where name = 'c1000000-0000-4000-8000-0000000000c1/unordered.jpg'$$,
  'a closed listing the student did not order stays private'
);
select is_empty(
  $$select 1 from storage.objects where name in ('c1000000-0000-4000-8000-0000000000a1/draft.jpg', 'c1000000-0000-4000-8000-0000000000a1/unlisted.jpg')$$,
  'a student cannot read draft or unlisted photos'
);
select throws_ok(
  $$update public.profiles set display_name = '   ' where id = 'd1000000-0000-4000-8000-000000000001'$$,
  '23514',
  null,
  'a whitespace-only display name is rejected'
);
select throws_ok(
  E'update public.profiles set display_name = ''a‮b'' where id = ''d1000000-0000-4000-8000-000000000001''',
  '23514',
  null,
  'bidi override characters are rejected in display names'
);
select throws_ok(
  $$insert into public.profiles (id, display_name) values ('d1000000-0000-4000-8000-0000000000ff', 'x')$$,
  '42501',
  null,
  'users cannot insert profiles directly'
);
select throws_ok(
  'truncate public.orders',
  '42501',
  null,
  'authenticated cannot truncate tables'
);
reset role;

-- ---------------------------------------------------------------------------
-- Canteen B
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1000000-0000-4000-8000-000000000004","role":"authenticated"}';

select is_empty(
  $$select 1 from storage.objects where name like 'c1000000-0000-4000-8000-0000000000a1/%' and name <> 'c1000000-0000-4000-8000-0000000000a1/active.jpg'$$,
  'canteen B cannot read canteen A private photos'
);
select is_empty(
  $$select 1 from public.listings where id = 'f1000000-0000-4000-8000-0000000000a2'$$,
  'canteen B cannot see canteen A draft listings'
);
select throws_ok('select pickup_code from public.orders', '42501', null, 'canteen staff cannot read pickup codes');
select throws_ok($$update public.daily_logs set produced = 99 where menu_item_id = 'e1000000-0000-4000-8000-0000000000a1'$$, '42501', null, 'staff cannot update daily logs directly');
select throws_ok($$delete from public.daily_logs where menu_item_id = 'e1000000-0000-4000-8000-0000000000a1'$$, '42501', null, 'staff cannot delete daily logs');
reset role;
select is(
  (select produced from public.daily_logs where menu_item_id = 'e1000000-0000-4000-8000-0000000000a1' and log_date = '2026-02-02'),
  10,
  'canteen B cannot update or delete canteen A daily logs'
);

-- ---------------------------------------------------------------------------
-- Canteen A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1000000-0000-4000-8000-000000000003","role":"authenticated"}';

select ok(
  (select count(*) from storage.objects where name like 'c1000000-0000-4000-8000-0000000000a1/%') = 3,
  'canteen A reads all of its own photos'
);
select throws_ok(
  $$insert into public.daily_logs (menu_item_id, log_date, produced, sold, is_simulated) values ('e1000000-0000-4000-8000-0000000000a1', '2026-02-03', 5, 1, true)$$,
  '42501', null, 'staff cannot set the simulated flag'
);
select throws_ok(
  $$insert into public.daily_logs (menu_item_id, log_date, produced, sold) values ('e1000000-0000-4000-8000-0000000000a1', '2099-01-01', 5, 1)$$,
  '42501', null, 'staff cannot insert logs directly (any date); upsert_daily_logs is the only path'
);
select lives_ok(
  $$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"e1000000-0000-4000-8000-0000000000a1","produced":6,"sold":2}]')$$,
  'staff log production through the RPC'
);
select throws_ok(
  $$update public.menu_items set normal_price = 12000 where id = 'e1000000-0000-4000-8000-0000000000a1'$$,
  '23514',
  'INVALID_PRICE',
  'normal price cannot drop to or below an open listing discount price'
);
select lives_ok(
  $$update public.menu_items set normal_price = 25000 where id = 'e1000000-0000-4000-8000-0000000000a1'$$,
  'normal price can be raised'
);
reset role;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1000000-0000-4000-8000-000000000005","role":"authenticated"}';
select throws_ok('select pickup_code from public.orders', '42501', null, 'admins cannot read pickup codes');
reset role;

-- ---------------------------------------------------------------------------
-- Catalog checks
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity),
  0,
  'every public table has RLS enabled'
);
select is(
  (select file_size_limit from storage.buckets where id = 'listing-photos'),
  2097152::bigint,
  'listing-photos is limited to 2 MiB'
);
select is(
  (select allowed_mime_types from storage.buckets where id = 'listing-photos'),
  array['image/jpeg', 'image/png', 'image/webp'],
  'listing-photos only accepts JPEG, PNG and WebP'
);
select is(
  (select column_default from information_schema.columns
   where table_schema = 'public' and table_name = 'listings' and column_name = 'status'),
  '''draft''::listing_status',
  'listings default to draft (never auto-published)'
);

-- Canteen B cannot modify canteen A storage objects or move itself to canteen A.
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1000000-0000-4000-8000-000000000004","role":"authenticated"}';
update storage.objects set name = 'c1000000-0000-4000-8000-0000000000b1/stolen.jpg'
  where name = 'c1000000-0000-4000-8000-0000000000a1/unlisted.jpg';
-- (Direct SQL deletes on storage.objects are blocked by Supabase's storage.protect_delete trigger.)
select throws_ok(
  $$update public.profiles set canteen_id = 'c1000000-0000-4000-8000-0000000000a1' where id = 'd1000000-0000-4000-8000-000000000004'$$,
  '42501',
  null,
  'canteen staff cannot change their own canteen_id'
);
select throws_ok(
  $$delete from public.profiles where id = 'd1000000-0000-4000-8000-000000000004'$$,
  '42501',
  null,
  'users cannot delete profiles'
);
reset role;
select ok(
  (select count(*) from storage.objects where name in ('c1000000-0000-4000-8000-0000000000a1/unlisted.jpg', 'c1000000-0000-4000-8000-0000000000a1/draft.jpg')) = 2,
  'canteen B cannot rename canteen A storage objects'
);

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is_empty('select 1 from storage.objects where bucket_id = ''listing-photos''', 'anon cannot read listing photos');
reset role;

select * from finish();
rollback;
