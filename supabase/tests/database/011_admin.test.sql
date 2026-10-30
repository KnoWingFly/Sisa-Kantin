-- Redesign v2: admin canteen management, audit log, deactivation, inactive-canteen defense in
-- depth, login ids, one account per canteen, preview_pickup, campus impact periods.
begin;
create extension if not exists pgtap with schema extensions;
select plan(79);

-- Fixtures: canteen X (active, staff + listings + orders), canteen Y (other), a student, an admin.
insert into public.canteens (id, name, location, login_id) values
  ('ad000000-0000-4000-8000-0000000000a1', 'Zz Admin X', 'Lantai 1', 'zz-admin-x'),
  ('ad000000-0000-4000-8000-0000000000b1', 'Zz Admin Y', 'Lantai 2', 'zz-admin-y');
insert into auth.users (id, email, raw_user_meta_data) values
  ('da100000-0000-4000-8000-000000000001', 'stu@admin.test', '{"display_name":"Pembeli Satu"}'),
  ('da100000-0000-4000-8000-000000000002', 'stu2@admin.test', '{"display_name":"Pembeli Dua"}'),
  ('da100000-0000-4000-8000-000000000003', 'staff.x@admin.test', '{"display_name":"Staf X"}'),
  ('da100000-0000-4000-8000-000000000004', 'staff.y@admin.test', '{"display_name":"Staf Y"}'),
  ('da100000-0000-4000-8000-000000000005', 'adm@admin.test', '{"display_name":"Admin Satu"}'),
  ('da100000-0000-4000-8000-000000000006', 'extra@admin.test', '{"display_name":"Extra"}');
update public.profiles set role = 'canteen', canteen_id = 'ad000000-0000-4000-8000-0000000000a1'
  where id = 'da100000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'ad000000-0000-4000-8000-0000000000b1'
  where id = 'da100000-0000-4000-8000-000000000004';
update public.profiles set role = 'admin' where id = 'da100000-0000-4000-8000-000000000005';

insert into public.menu_items (id, canteen_id, name, normal_price, category) values
  ('ae000000-0000-4000-8000-0000000000a1', 'ad000000-0000-4000-8000-0000000000a1', 'Zz Item X', 20000, 'Nasi'),
  ('ae000000-0000-4000-8000-0000000000b1', 'ad000000-0000-4000-8000-0000000000b1', 'Zz Item Y', 15000, 'Mie');
-- X: L1 active (total 6, available 3: 3 portions are reserved), L2 expired (history).
-- Y: L3 active.
insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status, created_at) values
  ('af000000-0000-4000-8000-0000000000a1', 'ae000000-0000-4000-8000-0000000000a1', 'ad000000-0000-4000-8000-0000000000a1', 'LX1', 6, 3, 12000, now() + interval '3 hours', 'active', now() - interval '1 hour'),
  ('af000000-0000-4000-8000-0000000000a2', 'ae000000-0000-4000-8000-0000000000a1', 'ad000000-0000-4000-8000-0000000000a1', 'LX2', 4, 4, 12000, now() - interval '1 day', 'expired', now() - interval '2 days'),
  ('af000000-0000-4000-8000-0000000000b1', 'ae000000-0000-4000-8000-0000000000b1', 'ad000000-0000-4000-8000-0000000000b1', 'LY1', 5, 5, 9000, now() + interval '3 hours', 'active', now());
insert into public.orders (id, listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status, picked_up_at, created_at) values
  ('a0000000-0000-4000-8000-0000000000e1', 'af000000-0000-4000-8000-0000000000a1', 'da100000-0000-4000-8000-000000000001', 2, 20000, 12000, 'ADMTAAA2', 'reserved', null, now()),
  ('a0000000-0000-4000-8000-0000000000e2', 'af000000-0000-4000-8000-0000000000a1', 'da100000-0000-4000-8000-000000000002', 1, 20000, 12000, 'ADMTAAA3', 'reserved', null, now()),
  ('a0000000-0000-4000-8000-0000000000e3', 'af000000-0000-4000-8000-0000000000a2', 'da100000-0000-4000-8000-000000000001', 3, 20000, 12000, 'ADMTAAA4', 'picked_up', now() - interval '2 days', now() - interval '2 days'),
  ('a0000000-0000-4000-8000-0000000000e4', 'af000000-0000-4000-8000-0000000000a2', 'da100000-0000-4000-8000-000000000002', 1, 20000, 12000, 'ADMTAAA5', 'picked_up', now() - interval '20 days', now() - interval '20 days'),
  ('a0000000-0000-4000-8000-0000000000e5', 'af000000-0000-4000-8000-0000000000a2', 'da100000-0000-4000-8000-000000000002', 1, 20000, 12000, 'ADMTAAA6', 'expired', null, now() - interval '2 days'),
  ('a0000000-0000-4000-8000-0000000000e6', 'af000000-0000-4000-8000-0000000000a2', 'da100000-0000-4000-8000-000000000002', 1, 20000, 12000, 'ADMTAAA7', 'cancelled', null, now() - interval '2 days'),
  ('a0000000-0000-4000-8000-0000000000e7', 'af000000-0000-4000-8000-0000000000b1', 'da100000-0000-4000-8000-000000000001', 1, 15000, 9000, 'ADMTAAA8', 'reserved', null, now());

-- ---------------------------------------------------------------------------
-- Schema invariants (as the superuser)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$insert into public.canteens (name, location, login_id) values ('Dup', 'x', 'zz-admin-x')$$,
  '23505', null, 'login_id is unique');
select throws_ok(
  $$insert into public.canteens (name, location, login_id) values ('Bad', 'x', 'Has Space')$$,
  '23514', null, 'login_id must be lowercase letters, digits, dot, dash or underscore');
select throws_ok(
  $$update public.profiles set role = 'canteen', canteen_id = 'ad000000-0000-4000-8000-0000000000a1'
    where id = 'da100000-0000-4000-8000-000000000006'$$,
  '23505', null, 'a canteen has at most one login account');
select lives_ok(
  $$update public.profiles set role = 'admin' where id = 'da100000-0000-4000-8000-000000000006'$$,
  'the index only limits canteen accounts');
update public.profiles set role = 'student' where id = 'da100000-0000-4000-8000-000000000006';

-- ---------------------------------------------------------------------------
-- Non-admins: audit log, login_id, every admin RPC
-- ---------------------------------------------------------------------------
insert into public.admin_audit_log (actor_id, action, canteen_id, details)
values ('da100000-0000-4000-8000-000000000005', 'canteen_created', 'ad000000-0000-4000-8000-0000000000a1', '{"name":"Zz Admin X"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.admin_audit_log), 0, 'students read no audit rows');
select throws_ok($$select login_id from public.canteens$$, '42501', null, 'API users cannot read the shared login id');
select throws_ok($$select * from public.admin_list_canteens()$$, 'P0001', 'NOT_ADMIN', 'student: admin_list_canteens');
select throws_ok($$select * from public.admin_get_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'student: admin_get_canteen');
select throws_ok($$select * from public.admin_canteen_history('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'student: admin_canteen_history');
select throws_ok($$select public.admin_update_canteen('ad000000-0000-4000-8000-0000000000a1', 'Hack', 'Hack')$$, 'P0001', 'NOT_ADMIN', 'student: admin_update_canteen');
select throws_ok($$select * from public.admin_deactivate_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'student: admin_deactivate_canteen');
select throws_ok($$select public.admin_activate_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'student: admin_activate_canteen');
select throws_ok($$insert into public.admin_audit_log (action) values ('canteen_created')$$, '42501', null, 'API users cannot write the audit log');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.admin_audit_log), 0, 'canteen staff read no audit rows');
select throws_ok($$select * from public.admin_list_canteens()$$, 'P0001', 'NOT_ADMIN', 'canteen: admin_list_canteens');
select throws_ok($$select * from public.admin_get_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'canteen: admin_get_canteen');
select throws_ok($$select * from public.admin_canteen_history('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'canteen: admin_canteen_history');
select throws_ok($$select public.admin_update_canteen('ad000000-0000-4000-8000-0000000000a1', 'Hack', 'Hack')$$, 'P0001', 'NOT_ADMIN', 'canteen: admin_update_canteen');
select throws_ok($$select * from public.admin_deactivate_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'canteen: admin_deactivate_canteen');
select throws_ok($$select public.admin_activate_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'P0001', 'NOT_ADMIN', 'canteen: admin_activate_canteen');
reset role;

select ok(not has_function_privilege('anon', 'public.admin_list_canteens()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.admin_deactivate_canteen(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.preview_pickup(text)', 'EXECUTE'), 'anon cannot execute the new RPCs');

-- ---------------------------------------------------------------------------
-- preview_pickup (canteen staff X; read-only, same checks as confirm_pickup)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000003","role":"authenticated"}';
select results_eq(
  $$select listing_title, quantity, total_due, student_name from public.preview_pickup('admt-aaa2')$$,
  $$values ('LX1'::text, 2, 24000, 'Pembeli Satu'::text)$$,
  'preview shows the title, quantity, total and student name (code is normalised)');
select throws_ok($$select * from public.preview_pickup('ADMTAAA8')$$, 'P0001', 'INVALID_CODE', 'another canteen''s code looks like a wrong code');
select throws_ok($$select * from public.preview_pickup('short')$$, 'P0001', 'INVALID_CODE', 'malformed code');
select throws_ok($$select * from public.preview_pickup('ADMTAAA4')$$, 'P0001', 'ALREADY_PICKED_UP', 'used code');
select throws_ok($$select * from public.preview_pickup('ADMTAAA6')$$, 'P0001', 'DEADLINE_PASSED', 'expired order');
select throws_ok($$select * from public.preview_pickup('ADMTAAA7')$$, 'P0001', 'INVALID_STATUS', 'cancelled order');
reset role;
update public.listings set pickup_deadline = now() - interval '1 minute' where id = 'af000000-0000-4000-8000-0000000000a1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select * from public.preview_pickup('ADMTAAA3')$$, 'P0001', 'DEADLINE_PASSED', 'reserved order past its deadline');
reset role;
update public.listings set pickup_deadline = now() + interval '3 hours' where id = 'af000000-0000-4000-8000-0000000000a1';
select is((select status::text from public.orders where id = 'a0000000-0000-4000-8000-0000000000e1'), 'reserved', 'preview does not change the order');
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$select * from public.preview_pickup('ADMTAAA2')$$, 'P0001', 'NOT_ALLOWED', 'students cannot preview pickups');
reset role;

-- ---------------------------------------------------------------------------
-- Admin: list, get, history, update
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000005","role":"authenticated"}';
select results_eq(
  $$select login_id, is_active, active_listings, active_portions from public.admin_list_canteens() where name = 'Zz Admin X'$$,
  $$values ('zz-admin-x'::text, true, 1, 3)$$,
  'admin_list_canteens: login id, status, active listings and remaining portions');
select results_eq(
  $$select portions_saved, rupiah_saved, pending_orders, active_menu_items, has_account from public.admin_get_canteen('ad000000-0000-4000-8000-0000000000a1')$$,
  $$values (4, 32000::bigint, 3, 1, true)$$,
  'admin_get_canteen: saved portions and rupiah (picked-up only), pending portions, menu items');
select is(
  (select jsonb_array_length(weekly_portions) from public.admin_get_canteen('ad000000-0000-4000-8000-0000000000a1')),
  7, 'weekly trend has 7 days');
select is(
  (select top_items -> 0 ->> 'name' from public.admin_get_canteen('ad000000-0000-4000-8000-0000000000a1')),
  'Zz Item X', 'top items are ranked by picked-up quantity');
select throws_ok($$select * from public.admin_get_canteen('ad000000-0000-4000-8000-00000000ffff')$$, 'P0001', 'CANTEEN_NOT_FOUND', 'unknown canteen');
select throws_ok($$select public.admin_update_canteen('ad000000-0000-4000-8000-0000000000a1', 'x', 'Lantai 1')$$, 'P0001', 'VALIDATION_ERROR', 'name must have at least 2 characters');
select throws_ok($$select public.admin_update_canteen('ad000000-0000-4000-8000-0000000000a1', 'Valid', '')$$, 'P0001', 'VALIDATION_ERROR', 'location is required');
select lives_ok($$select public.admin_update_canteen('ad000000-0000-4000-8000-0000000000a1', '  Zz Admin X2  ', 'Lantai 3')$$, 'update succeeds');
select results_eq(
  $$select name, location, login_id from public.admin_get_canteen('ad000000-0000-4000-8000-0000000000a1')$$,
  $$values ('Zz Admin X2'::text, 'Lantai 3'::text, 'zz-admin-x'::text)$$,
  'name and location changed; login id untouched');
select results_eq(
  $$select action, actor_name, details -> 'after' ->> 'name' from public.admin_canteen_history('ad000000-0000-4000-8000-0000000000a1') where action = 'canteen_updated'$$,
  $$values ('canteen_updated'::text, 'Admin Satu'::text, 'Zz Admin X2'::text)$$,
  'the update is in the history with the actor''s name');
reset role;

-- ---------------------------------------------------------------------------
-- Deactivation
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000005","role":"authenticated"}';
select results_eq(
  $$select closed_listings, cancelled_orders from public.admin_deactivate_canteen('ad000000-0000-4000-8000-0000000000a1')$$,
  $$values (1, 2)$$, 'deactivation reports 1 closed listing and 2 cancelled orders');
reset role;
select is((select is_active from public.canteens where id = 'ad000000-0000-4000-8000-0000000000a1'), false, 'canteen is inactive');
select results_eq(
  $$select status::text, quantity_available from public.listings where id = 'af000000-0000-4000-8000-0000000000a1'$$,
  $$values ('closed'::text, 6)$$, 'listing closed and the 3 reserved portions returned to stock once');
select results_eq(
  $$select id::text, status::text from public.orders where listing_id = 'af000000-0000-4000-8000-0000000000a1' order by id$$,
  $$values ('a0000000-0000-4000-8000-0000000000e1', 'cancelled'), ('a0000000-0000-4000-8000-0000000000e2', 'cancelled')$$,
  'reserved orders are cancelled');
select is((select status::text from public.orders where id = 'a0000000-0000-4000-8000-0000000000e3'), 'picked_up', 'picked-up history is untouched');
select is((select status::text from public.listings where id = 'af000000-0000-4000-8000-0000000000b1'), 'active', 'other canteens are untouched');
select is((select status::text from public.orders where id = 'a0000000-0000-4000-8000-0000000000e7'), 'reserved', 'other canteens'' orders are untouched');
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000005","role":"authenticated"}';
select results_eq(
  $$select closed_listings, cancelled_orders from public.admin_deactivate_canteen('ad000000-0000-4000-8000-0000000000a1')$$,
  $$values (0, 0)$$, 'deactivating again does nothing (safe to retry)');
select results_eq(
  $$select count(*)::int, max(details ->> 'cancelled_orders') from public.admin_canteen_history('ad000000-0000-4000-8000-0000000000a1') where action = 'canteen_deactivated'$$,
  $$values (1, '2'::text)$$, 'one audit row with the counts, no duplicate');
reset role;
select is((select quantity_available from public.listings where id = 'af000000-0000-4000-8000-0000000000a1'), 6, 'a second call does not return stock twice');

-- ---------------------------------------------------------------------------
-- Inactive canteen: staff are rejected everywhere; students see nothing
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(private.current_canteen_id(), null, 'an inactive canteen has no staff identity');
select throws_ok(
  $$select public.create_listing('ae000000-0000-4000-8000-0000000000a1', 2, 10000, now() + interval '2 hours')$$,
  'P0001', 'NOT_ALLOWED', 'create_listing rejected');
select throws_ok(
  $$select public.upsert_daily_logs(current_date, '[{"menu_item_id":"ae000000-0000-4000-8000-0000000000a1","produced":5,"sold":2}]'::jsonb)$$,
  'P0001', 'NOT_ALLOWED', 'upsert_daily_logs rejected');
select throws_ok($$select * from public.confirm_pickup('ADMTAAA3')$$, 'P0001', 'NOT_ALLOWED', 'confirm_pickup rejected');
select throws_ok($$select * from public.preview_pickup('ADMTAAA3')$$, 'P0001', 'NOT_ALLOWED', 'preview_pickup rejected');
select throws_ok(
  $$insert into public.menu_items (canteen_id, name, normal_price) values ('ad000000-0000-4000-8000-0000000000a1', 'New', 5000)$$,
  '42501', null, 'menu item insert rejected by RLS');
select is((select count(*)::int from public.menu_items where canteen_id = 'ad000000-0000-4000-8000-0000000000a1'), 0, 'staff of an inactive canteen see no menu items');
select is((select count(*)::int from public.listings where canteen_id = 'ad000000-0000-4000-8000-0000000000a1'), 0, 'staff of an inactive canteen see no listings');
select is((select count(*)::int from public.orders), 0, 'staff of an inactive canteen see no orders');
select is((select count(*)::int from public.predictions), 0, 'staff of an inactive canteen see no predictions');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.canteens where id = 'ad000000-0000-4000-8000-0000000000a1'), 0, 'students do not see the inactive canteen');
select is((select count(*)::int from public.menu_items where canteen_id = 'ad000000-0000-4000-8000-0000000000a1'), 0, 'students do not see its menu items');
select is((select count(*)::int from public.listings where canteen_id = 'ad000000-0000-4000-8000-0000000000a1'), 0, 'students do not see its listings');
select is((select count(*)::int from public.canteens where id = 'ad000000-0000-4000-8000-0000000000b1'), 1, 'active canteens stay visible');
reset role;
-- A closed listing of an inactive canteen cannot be reserved either.
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok($$select * from public.reserve_listing('af000000-0000-4000-8000-0000000000a1', 1)$$, 'P0001', 'LISTING_CLOSED', 'a closed listing of an inactive canteen cannot be reserved');
reset role;

-- ---------------------------------------------------------------------------
-- Reactivation
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000005","role":"authenticated"}';
select lives_ok($$select public.admin_activate_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'reactivation succeeds');
select lives_ok($$select public.admin_activate_canteen('ad000000-0000-4000-8000-0000000000a1')$$, 'and is safe to repeat');
select is(
  (select count(*)::int from public.admin_canteen_history('ad000000-0000-4000-8000-0000000000a1') where action = 'canteen_reactivated'), 1,
  'one reactivation audit row');
reset role;
select is((select status::text from public.listings where id = 'af000000-0000-4000-8000-0000000000a1'), 'closed', 'closed listings stay closed');
select is((select status::text from public.orders where id = 'a0000000-0000-4000-8000-0000000000e1'), 'cancelled', 'cancelled orders stay cancelled');
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000003","role":"authenticated"}';
select isnt(private.current_canteen_id(), null, 'staff regain their identity');
select lives_ok(
  $$select public.create_listing('ae000000-0000-4000-8000-0000000000a1', 2, 10000, now() + interval '2 hours')$$,
  'and can create listings again');
reset role;

-- ---------------------------------------------------------------------------
-- Campus impact (periods, activity fields) and the student's weekly impact
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000005","role":"authenticated"}';
select results_eq(
  $$select portions_saved from public.get_campus_impact('all') where canteen_name = 'Zz Admin X2'$$,
  $$values (4)$$, 'all time counts both picked-up orders');
select results_eq(
  $$select portions_saved from public.get_campus_impact('week') where canteen_name = 'Zz Admin X2'$$,
  $$values (3)$$, 'week counts only the last 7 days');
select results_eq(
  $$select portions_saved from public.get_campus_impact('month') where canteen_name = 'Zz Admin X2'$$,
  $$values (4)$$, 'month counts the last 30 days (the 20-day-old pickup is included)');
select throws_ok($$select * from public.get_campus_impact('year')$$, 'P0001', 'INVALID_INPUT', 'unknown period');
select results_eq(
  $$select is_active, has_account, last_sign_in_at is null from public.get_campus_impact() where canteen_name = 'Zz Admin Y'$$,
  $$values (true, true, true)$$, 'attention fields: status, account and sign-in');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"da100000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.get_my_weekly_impact()), 7, 'weekly impact has 7 days');
select is((select sum(portions)::int from public.get_my_weekly_impact()), 3, 'weekly impact counts the student''s picked-up portions in the last 7 days');
reset role;

select * from finish();
rollback;
