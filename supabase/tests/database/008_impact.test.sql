-- Impact RPCs: students see only their own; only admins can call the campus RPC.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into public.canteens (id, name) values
  ('c7000000-0000-4000-8000-0000000000a1', 'Zz Impact A'),
  ('c7000000-0000-4000-8000-0000000000b1', 'Zz Impact B'),
  ('c7000000-0000-4000-8000-0000000000c1', 'Zz Impact C (no orders)');
insert into auth.users (id, email, raw_user_meta_data) values
  ('d7000000-0000-4000-8000-000000000001', 's1@impact.test', '{"display_name":"S1"}'),
  ('d7000000-0000-4000-8000-000000000002', 's2@impact.test', '{"display_name":"S2"}'),
  ('d7000000-0000-4000-8000-000000000003', 'staff@impact.test', '{"display_name":"Staff"}'),
  ('d7000000-0000-4000-8000-000000000005', 'adm@impact.test', '{"display_name":"Adm"}');
update public.profiles set role = 'canteen', canteen_id = 'c7000000-0000-4000-8000-0000000000a1'
  where id = 'd7000000-0000-4000-8000-000000000003';
update public.profiles set role = 'admin' where id = 'd7000000-0000-4000-8000-000000000005';

insert into public.menu_items (id, canteen_id, name, normal_price) values
  ('e7000000-0000-4000-8000-0000000000a1', 'c7000000-0000-4000-8000-0000000000a1', 'A', 20000),
  ('e7000000-0000-4000-8000-0000000000b1', 'c7000000-0000-4000-8000-0000000000b1', 'B', 15000);
insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status) values
  ('f7000000-0000-4000-8000-0000000000a1', 'e7000000-0000-4000-8000-0000000000a1', 'c7000000-0000-4000-8000-0000000000a1', 'LA', 20, 10, 12000, now() + interval '2 hours', 'active'),
  ('f7000000-0000-4000-8000-0000000000b1', 'e7000000-0000-4000-8000-0000000000b1', 'c7000000-0000-4000-8000-0000000000b1', 'LB', 20, 10, 9000, now() + interval '2 hours', 'active');

-- Fixtures (prices are per-order snapshots):
-- S1: A picked up 2 x (20000-12000) = 16000; B picked up 1 x (15000-9000) = 6000; A cancelled 3; B reserved 1.
-- S2: A picked up 3 x 8000 = 24000; A expired 2.
insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status, picked_up_at) values
  ('f7000000-0000-4000-8000-0000000000a1', 'd7000000-0000-4000-8000-000000000001', 2, 20000, 12000, 'MPCTAAA2', 'picked_up', now()),
  ('f7000000-0000-4000-8000-0000000000b1', 'd7000000-0000-4000-8000-000000000001', 1, 15000, 9000, 'MPCTAAA3', 'picked_up', now()),
  ('f7000000-0000-4000-8000-0000000000a1', 'd7000000-0000-4000-8000-000000000001', 3, 20000, 12000, 'MPCTAAA4', 'cancelled', null),
  ('f7000000-0000-4000-8000-0000000000b1', 'd7000000-0000-4000-8000-000000000001', 1, 15000, 9000, 'MPCTAAA5', 'reserved', null),
  ('f7000000-0000-4000-8000-0000000000a1', 'd7000000-0000-4000-8000-000000000002', 3, 20000, 12000, 'MPCTAAA6', 'picked_up', now()),
  ('f7000000-0000-4000-8000-0000000000a1', 'd7000000-0000-4000-8000-000000000002', 2, 20000, 12000, 'MPCTAAA7', 'expired', null);

select ok(not has_function_privilege('anon', 'public.get_my_impact()', 'EXECUTE'), 'anon cannot read impact');
select ok(not has_function_privilege('anon', 'public.get_campus_impact(text)', 'EXECUTE'), 'anon cannot read campus impact');
select ok(
  not (select prosecdef from pg_proc where oid = 'public.get_campus_impact(text)'::regprocedure)
  and not (select prosecdef from pg_proc where oid = 'public.get_my_impact()'::regprocedure),
  'both impact functions run with the caller''s rights (security invoker)'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"d7000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq(
  'select portions_saved, rupiah_saved, picked_up_orders from public.get_my_impact()',
  $$values (3, 22000::bigint, 2)$$,
  'student 1 sees only own picked-up orders: 3 portions, Rp 22.000, 2 orders'
);
select throws_ok('select * from public.get_campus_impact()', 'P0001', 'NOT_ALLOWED', 'students cannot read campus impact');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d7000000-0000-4000-8000-000000000002","role":"authenticated"}';
select results_eq(
  'select portions_saved, rupiah_saved, picked_up_orders from public.get_my_impact()',
  $$values (3, 24000::bigint, 1)$$,
  'student 2 sees only own: expired orders do not count'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d7000000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok('select * from public.get_campus_impact()', 'P0001', 'NOT_ALLOWED', 'canteen staff cannot read campus impact');
select results_eq(
  'select portions_saved, rupiah_saved, picked_up_orders from public.get_my_impact()',
  $$values (0, 0::bigint, 0)$$,
  'staff have no personal impact'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d7000000-0000-4000-8000-000000000005","role":"authenticated"}';
select results_eq(
  $$select canteen_name, portions_saved, rupiah_saved, picked_up_orders from public.get_campus_impact() where canteen_name like 'Zz Impact%'$$,
  $$values ('Zz Impact A'::text, 5, 40000::bigint, 2),
           ('Zz Impact B'::text, 1, 6000::bigint, 1),
           ('Zz Impact C (no orders)'::text, 0, 0::bigint, 0)$$,
  'admin sees per-canteen totals, including canteens without pickups'
);
select is(
  (select sum(portions_saved)::int from public.get_campus_impact() where canteen_name like 'Zz Impact%'),
  6,
  'campus portions = sum of all picked-up quantities'
);
select is(
  (select sum(rupiah_saved)::bigint from public.get_campus_impact() where canteen_name like 'Zz Impact%'),
  46000::bigint,
  'campus rupiah = sum of (normal - discount) x quantity'
);
reset role;

-- Prices are snapshots: a later menu price change does not rewrite history.
update public.menu_items set normal_price = 50000 where id = 'e7000000-0000-4000-8000-0000000000a1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"d7000000-0000-4000-8000-000000000001","role":"authenticated"}';
select results_eq(
  'select rupiah_saved from public.get_my_impact()',
  $$values (22000::bigint)$$,
  'impact uses the price snapshot on each order'
);
reset role;

select * from finish();
rollback;
