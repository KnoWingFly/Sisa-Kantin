-- Reservation RPCs, order status machine and expiry.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

-- Fixtures ------------------------------------------------------------------
insert into public.canteens (id, name) values
  ('c2000000-0000-4000-8000-0000000000a1', 'Res Canteen A'),
  ('c2000000-0000-4000-8000-0000000000b1', 'Res Canteen B');

insert into auth.users (id, email, raw_user_meta_data) values
  ('d2000000-0000-4000-8000-000000000001', 's1@res.test', '{"display_name":"S1"}'),
  ('d2000000-0000-4000-8000-000000000002', 's2@res.test', '{"display_name":"S2"}'),
  ('d2000000-0000-4000-8000-000000000003', 'staff.a@res.test', '{"display_name":"Staff A"}'),
  ('d2000000-0000-4000-8000-000000000004', 'staff.b@res.test', '{"display_name":"Staff B"}');
update public.profiles set role = 'canteen', canteen_id = 'c2000000-0000-4000-8000-0000000000a1'
  where id = 'd2000000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'c2000000-0000-4000-8000-0000000000b1'
  where id = 'd2000000-0000-4000-8000-000000000004';

insert into public.menu_items (id, canteen_id, name, normal_price, is_active) values
  ('e2000000-0000-4000-8000-0000000000a1', 'c2000000-0000-4000-8000-0000000000a1', 'Nasi A', 20000, true),
  ('e2000000-0000-4000-8000-0000000000a2', 'c2000000-0000-4000-8000-0000000000a1', 'Off menu', 20000, false),
  ('e2000000-0000-4000-8000-0000000000b1', 'c2000000-0000-4000-8000-0000000000b1', 'Nasi B', 20000, true);

insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status, cooked_at) values
  -- L1: plenty of stock
  ('f2000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-0000000000a1', 'c2000000-0000-4000-8000-0000000000a1', 'L1', 10, 10, 12000, now() + interval '2 hours', 'active', null),
  -- L2: 1 left
  ('f2000000-0000-4000-8000-000000000002', 'e2000000-0000-4000-8000-0000000000a1', 'c2000000-0000-4000-8000-0000000000a1', 'L2', 1, 1, 12000, now() + interval '2 hours', 'active', null),
  -- L3: closed
  ('f2000000-0000-4000-8000-000000000003', 'e2000000-0000-4000-8000-0000000000a1', 'c2000000-0000-4000-8000-0000000000a1', 'L3', 5, 5, 12000, now() + interval '2 hours', 'closed', null),
  -- L4: deadline passed but cron has not run yet
  ('f2000000-0000-4000-8000-000000000004', 'e2000000-0000-4000-8000-0000000000a1', 'c2000000-0000-4000-8000-0000000000a1', 'L4', 5, 5, 12000, now() - interval '1 minute', 'active', now() - interval '2 hours'),
  -- L5: will become overdue (orders created first, then the deadline is moved)
  ('f2000000-0000-4000-8000-000000000005', 'e2000000-0000-4000-8000-0000000000b1', 'c2000000-0000-4000-8000-0000000000b1', 'L5', 6, 6, 9000, now() + interval '2 hours', 'active', null);

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.reserve_listing(uuid, integer)', 'EXECUTE'), 'anon cannot reserve');
select ok(not has_function_privilege('anon', 'public.cancel_order(uuid)', 'EXECUTE'), 'anon cannot cancel');
select ok(not has_function_privilege('anon', 'public.create_listing(uuid, integer, integer, timestamptz, text, text, timestamptz, timestamptz)', 'EXECUTE'), 'anon cannot create listings');
select ok(not has_function_privilege('anon', 'public.get_my_orders()', 'EXECUTE'), 'anon cannot read orders');
select ok(not has_function_privilege('authenticated', 'private.expire_overdue()', 'EXECUTE'), 'API users cannot run the expiry job');
select ok(has_function_privilege('authenticated', 'public.reserve_listing(uuid, integer)', 'EXECUTE'), 'signed-in users can call reserve_listing');
select is(
  (select count(*)::int from cron.job where jobname = 'expire-overdue' and schedule = '* * * * *' and active),
  1,
  'expiry job is scheduled every minute'
);

-- ---------------------------------------------------------------------------
-- reserve_listing as student 1
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000001","role":"authenticated"}';

select lives_ok(
  $$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000001', 2)$$,
  'a student can reserve 2 portions'
);
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000001', 4)$$, 'P0001', 'LIMIT_REACHED', 'more than 3 portions per order is rejected');
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000001', 0)$$, 'P0001', 'INVALID_QUANTITY', 'zero portions is rejected');
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000003', 1)$$, 'P0001', 'LISTING_CLOSED', 'a closed listing cannot be reserved');
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000004', 1)$$, 'P0001', 'DEADLINE_PASSED', 'a listing past its deadline cannot be reserved');
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-0000000000ff', 1)$$, 'P0001', 'LISTING_CLOSED', 'an unknown listing is reported as closed');
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000002', 2)$$, 'P0001', 'INSUFFICIENT_STOCK', 'cannot reserve more than the remaining stock');
select lives_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000002', 1)$$, 'can reserve the last portion');
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000002', 1)$$, 'P0001', 'INSUFFICIENT_STOCK', 'sold out after the last portion');
select lives_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000005', 1)$$, 'third active order is allowed');
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000001', 1)$$, 'P0001', 'LIMIT_REACHED', 'a fourth concurrent reserved order is rejected');

select is((select count(*)::int from public.get_my_orders()), 3, 'get_my_orders returns the caller''s orders');
select ok(
  (select bool_and(pickup_code ~ '^[A-HJ-NP-Z2-9]{8}$') from public.get_my_orders()),
  'pickup codes are 8 chars from the unambiguous alphabet'
);
select is(
  (select unit_normal_price || '/' || unit_discount_price from public.get_my_orders() where listing_id = 'f2000000-0000-4000-8000-000000000001'),
  '20000/12000',
  'order snapshots normal and discount prices'
);
select ok(
  (select bool_and(
     canteen_id is not null and canteen_location is not null and category is not null
     and listing_status is not null and quantity_available is not null
   ) from public.get_my_orders()),
  'orders carry the history context (canteen, category, listing status, stock)'
);
reset role;

select is((select quantity_available from public.listings where id = 'f2000000-0000-4000-8000-000000000001'), 8, 'stock decremented by 2');
select is((select quantity_available from public.listings where id = 'f2000000-0000-4000-8000-000000000002'), 0, 'last portion sold, stock is 0');

-- Student 2 cannot see student 1 orders and canteen cannot reserve.
set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.get_my_orders()), 0, 'another student sees none of those orders');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000001', 1)$$, 'P0001', 'NOT_ALLOWED', 'canteen staff cannot reserve');
reset role;

-- ---------------------------------------------------------------------------
-- cancel_order
-- ---------------------------------------------------------------------------
create temp table t_ids as
  select id, listing_id from public.orders where student_id = 'd2000000-0000-4000-8000-000000000001';
grant select on t_ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000002","role":"authenticated"}';
select throws_ok(
  format('select public.cancel_order(%L)', (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000001')),
  'P0001', 'NOT_ALLOWED', 'a student cannot cancel someone else''s order'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok(
  format('select public.cancel_order(%L)', (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000001')),
  'a student can cancel their own reserved order'
);
select throws_ok(
  format('select public.cancel_order(%L)', (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000001')),
  'P0001', 'INVALID_STATUS', 'cancelling twice is rejected'
);
reset role;
select is((select quantity_available from public.listings where id = 'f2000000-0000-4000-8000-000000000001'), 10, 'cancel returned the stock exactly once');
select is((select status::text from public.orders where id = (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000001')), 'cancelled', 'order is cancelled');

-- ---------------------------------------------------------------------------
-- Status machine (applies even to privileged writers)
-- ---------------------------------------------------------------------------
select throws_ok(
  format($$update public.orders set status = 'reserved' where id = %L$$, (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000001')),
  'P0001', 'INVALID_STATUS', 'cancelled -> reserved is illegal'
);
select throws_ok(
  format($$update public.orders set status = 'picked_up', picked_up_at = now() where id = %L$$, (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000001')),
  'P0001', 'INVALID_STATUS', 'cancelled -> picked_up is illegal'
);
select throws_ok(
  format($$update public.orders set quantity = 3 where id = %L$$, (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000002')),
  'P0001', 'INVALID_STATUS', 'order snapshot fields are immutable'
);
select throws_ok(
  $$update public.orders set status = 'picked_up' where id = (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000002')$$,
  '23514', null, 'picked_up requires picked_up_at'
);

-- ---------------------------------------------------------------------------
-- expire_overdue (fixtures, no sleeps): move L5's deadline into the past.
-- ---------------------------------------------------------------------------
update public.listings set pickup_deadline = now() - interval '1 second'
  where id in ('f2000000-0000-4000-8000-000000000005', 'f2000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(
  (select status::text from public.get_my_orders() where listing_id = 'f2000000-0000-4000-8000-000000000005'),
  'expired',
  'an overdue order shows as expired even before the job runs'
);
select throws_ok(
  format('select public.cancel_order(%L)', (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000005')),
  'P0001', 'DEADLINE_PASSED', 'an overdue order cannot be cancelled'
);
select lives_ok(
  $$select * from public.reserve_listing('f2000000-0000-4000-8000-000000000001', 1)$$,
  'overdue orders do not count toward the active-order limit'
);
reset role;

select is(private.expire_overdue(), 2, 'expiry marks the two overdue orders expired');
select is((select quantity_available from public.listings where id = 'f2000000-0000-4000-8000-000000000005'), 6, 'expired order stock returned');
select is((select quantity_available from public.listings where id = 'f2000000-0000-4000-8000-000000000002'), 1, 'expired last-portion stock returned');
select is((select status::text from public.listings where id = 'f2000000-0000-4000-8000-000000000005'), 'expired', 'overdue listing is expired');
select is((select status::text from public.listings where id = 'f2000000-0000-4000-8000-000000000004'), 'expired', 'overdue listing without orders is expired');
select is((select status::text from public.listings where id = 'f2000000-0000-4000-8000-000000000001'), 'active', 'future listing stays active');
select is(private.expire_overdue(), 0, 'running the job again expires nothing');
select is((select quantity_available from public.listings where id = 'f2000000-0000-4000-8000-000000000005'), 6, 'stock is returned exactly once');
select throws_ok(
  format($$update public.orders set status = 'cancelled' where id = %L$$, (select id from t_ids where listing_id = 'f2000000-0000-4000-8000-000000000005')),
  'P0001', 'INVALID_STATUS', 'expired -> cancelled is illegal'
);

-- ---------------------------------------------------------------------------
-- create_listing
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$select public.create_listing('e2000000-0000-4000-8000-0000000000a1', 5, 10000, now() + interval '1 hour')$$,
  'P0001', 'NOT_ALLOWED', 'students cannot create listings'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d2000000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select public.create_listing('e2000000-0000-4000-8000-0000000000b1', 5, 10000, now() + interval '1 hour')$$, 'P0001', 'NOT_ALLOWED', 'canteen A cannot list canteen B items');
select throws_ok($$select public.create_listing('e2000000-0000-4000-8000-0000000000a1', 5, 20000, now() + interval '1 hour')$$, 'P0001', 'INVALID_PRICE', 'discount must be below the normal price');
select throws_ok($$select public.create_listing('e2000000-0000-4000-8000-0000000000a1', 0, 10000, now() + interval '1 hour')$$, 'P0001', 'INVALID_QUANTITY', 'quantity must be positive');
select throws_ok($$select public.create_listing('e2000000-0000-4000-8000-0000000000a1', 5, 10000, now() - interval '1 minute')$$, 'P0001', 'DEADLINE_PASSED', 'deadline must be in the future');
select throws_ok($$select public.create_listing('e2000000-0000-4000-8000-0000000000a2', 5, 10000, now() + interval '1 hour')$$, 'P0001', 'INVALID_INPUT', 'inactive menu items cannot be listed');
-- Photos now belong to menu items; a canteen cannot point its menu photo into another folder.
select throws_ok(
  $$update public.menu_items set photo_path = 'c2000000-0000-4000-8000-0000000000b1/menu/x.jpg' where id = 'e2000000-0000-4000-8000-0000000000a1'$$,
  '23514', null, 'photo must be in the caller''s canteen folder'
);
select lives_ok(
  $$select public.create_listing('e2000000-0000-4000-8000-0000000000a1', 5, 10000, now() + interval '1 hour')$$,
  'canteen staff can create a listing for their own item'
);
reset role;
select is(
  (select title || '|' || status || '|' || quantity_available from public.listings
   where menu_item_id = 'e2000000-0000-4000-8000-0000000000a1' and quantity_total = 5 and discount_price = 10000),
  'Nasi A|active|5',
  'new listing defaults its title to the menu item and is active with full stock'
);

select * from finish();
rollback;
