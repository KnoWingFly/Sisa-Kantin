-- Student impact v2: overview, current week, canteen breakdown, recent rescues, campus aggregates
-- and the weekly goal. Personal RPCs are definer-scoped to auth.uid(); the campus one is aggregate-only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- ---------------------------------------------------------------------------
-- Fixtures: two canteens with picked-up orders, one quiet canteen, two students, staff and admin.
-- ---------------------------------------------------------------------------
insert into public.canteens (id, name, location) values
  ('c7100000-0000-4000-8000-0000000000a1', 'Zz Impact A', 'Lantai 1'),
  ('c7100000-0000-4000-8000-0000000000b1', 'Zz Impact B', 'Lantai 2'),
  ('c7100000-0000-4000-8000-0000000000c1', 'Zz Impact C (no orders)', 'Lantai 3');
insert into auth.users (id, email, raw_user_meta_data) values
  ('d7100000-0000-4000-8000-000000000001', 's1@impact2.test', '{"display_name":"Satu"}'),
  ('d7100000-0000-4000-8000-000000000002', 's2@impact2.test', '{"display_name":"Dua"}'),
  ('d7100000-0000-4000-8000-000000000003', 'staff@impact2.test', '{"display_name":"Staf"}'),
  ('d7100000-0000-4000-8000-000000000004', 'adm@impact2.test', '{"display_name":"Admin"}');
update public.profiles set role = 'canteen', canteen_id = 'c7100000-0000-4000-8000-0000000000a1'
  where id = 'd7100000-0000-4000-8000-000000000003';
update public.profiles set role = 'admin' where id = 'd7100000-0000-4000-8000-000000000004';

insert into public.menu_items (id, canteen_id, name, normal_price) values
  ('e7100000-0000-4000-8000-0000000000a1', 'c7100000-0000-4000-8000-0000000000a1', 'Menu A', 20000),
  ('e7100000-0000-4000-8000-0000000000b1', 'c7100000-0000-4000-8000-0000000000b1', 'Menu B', 15000);
insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status) values
  ('f7100000-0000-4000-8000-0000000000a1', 'e7100000-0000-4000-8000-0000000000a1', 'c7100000-0000-4000-8000-0000000000a1', 'Listing A', 50, 40, 12000, now() + interval '2 hours', 'active'),
  ('f7100000-0000-4000-8000-0000000000b1', 'e7100000-0000-4000-8000-0000000000b1', 'c7100000-0000-4000-8000-0000000000b1', 'Listing B', 50, 40, 9000, now() + interval '2 hours', 'active');

-- Baseline campus totals before the fixture orders, so the assertions below test the delta the
-- fixtures add without depending on the seed's own picked-up orders.
create temporary table campus_before as
select portions_saved, rupiah_saved, students, canteens, portions_30d
from public.get_campus_impact_summary();
grant select on campus_before to authenticated;

-- S1: this week Mon 1 (A), Wed 2 (A), Fri 3 (B); last week 3 (B); 45 days ago 1 (A);
--     a cancelled and a reserved order that must never count.
-- S2: one picked-up portion this week (A).
-- Prices are snapshots: A saves 8000/portion, B saves 6000/portion.
do $$
declare
  v_ws date := (now() at time zone 'Asia/Jakarta')::date
    - (extract(isodow from (now() at time zone 'Asia/Jakarta')::date)::int - 1);
begin
  insert into public.orders
    (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status, picked_up_at)
  values
    ('f7100000-0000-4000-8000-0000000000a1', 'd7100000-0000-4000-8000-000000000001', 1, 20000, 12000, 'STMPAA22', 'picked_up',
      ((v_ws + 0)::timestamp + interval '12 hours') at time zone 'Asia/Jakarta'),
    ('f7100000-0000-4000-8000-0000000000a1', 'd7100000-0000-4000-8000-000000000001', 2, 20000, 12000, 'STMPAA33', 'picked_up',
      ((v_ws + 2)::timestamp + interval '12 hours') at time zone 'Asia/Jakarta'),
    ('f7100000-0000-4000-8000-0000000000b1', 'd7100000-0000-4000-8000-000000000001', 3, 15000, 9000, 'STMPAA44', 'picked_up',
      ((v_ws + 4)::timestamp + interval '12 hours') at time zone 'Asia/Jakarta'),
    ('f7100000-0000-4000-8000-0000000000b1', 'd7100000-0000-4000-8000-000000000001', 3, 15000, 9000, 'STMPAA55', 'picked_up',
      ((v_ws - 4)::timestamp + interval '12 hours') at time zone 'Asia/Jakarta'),
    ('f7100000-0000-4000-8000-0000000000a1', 'd7100000-0000-4000-8000-000000000001', 1, 20000, 12000, 'STMPAA66', 'picked_up',
      now() - interval '45 days'),
    ('f7100000-0000-4000-8000-0000000000a1', 'd7100000-0000-4000-8000-000000000001', 3, 20000, 12000, 'STMPAA77', 'cancelled', null),
    ('f7100000-0000-4000-8000-0000000000b1', 'd7100000-0000-4000-8000-000000000001', 1, 15000, 9000, 'STMPAA88', 'reserved', null),
    ('f7100000-0000-4000-8000-0000000000a1', 'd7100000-0000-4000-8000-000000000002', 1, 20000, 12000, 'STMPAA99', 'picked_up', now());
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: anon gets nothing; the personal and campus RPCs are SECURITY DEFINER.
-- ---------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.get_my_impact_overview()', 'EXECUTE'), 'anon cannot read the overview');
select ok(not has_function_privilege('anon', 'public.get_my_week_impact()', 'EXECUTE'), 'anon cannot read the week');
select ok(not has_function_privilege('anon', 'public.get_my_impact_by_canteen()', 'EXECUTE'), 'anon cannot read per-canteen impact');
select ok(not has_function_privilege('anon', 'public.get_my_recent_rescues(integer)', 'EXECUTE'), 'anon cannot read recent rescues');
select ok(not has_function_privilege('anon', 'public.get_campus_impact_summary()', 'EXECUTE'), 'anon cannot read campus totals');
select ok(not has_function_privilege('anon', 'public.set_my_weekly_goal(integer)', 'EXECUTE'), 'anon cannot set a goal');
select ok(
  (select bool_and(prosecdef) from pg_proc
    where oid in (
      'public.get_my_impact_overview()'::regprocedure,
      'public.get_my_week_impact()'::regprocedure,
      'public.get_my_impact_by_canteen()'::regprocedure,
      'public.get_my_recent_rescues(integer)'::regprocedure,
      'public.set_my_weekly_goal(integer)'::regprocedure
    )),
  'personal impact RPCs run as definer and scope by auth.uid() themselves'
);
select ok(
  (select prosecdef from pg_proc where oid = 'public.get_campus_impact_summary()'::regprocedure),
  'campus summary is definer because it aggregates every student, returning aggregates only'
);

-- ---------------------------------------------------------------------------
-- Student 1 (S1)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d7100000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select weekly_goal_portions from public.get_my_impact_overview()),
  10,
  'new profiles start with a weekly goal of 10 portions'
);
select results_eq(
  $$select portions_saved, rupiah_saved, picked_up_orders, canteens_helped
    from public.get_my_impact_overview()$$,
  $$values (10, 68000::bigint, 5, 2)$$,
  'S1 overview counts only own picked-up orders: 10 portions, Rp 68.000, 5 orders, 2 canteens'
);
select ok(
  (select first_pickup_at from public.get_my_impact_overview()) is not null,
  'S1 overview carries the first pickup date'
);
select is(
  (select count(*)::int from public.get_my_week_impact()),
  7,
  'the week always has seven day rows'
);
select results_eq(
  $$select extract(isodow from week_start)::int, (week_end - week_start)::int
    from public.get_my_week_impact() group by week_start, week_end$$,
  $$values (1, 6)$$,
  'the week starts on Monday and ends six days later'
);
select results_eq(
  $$select distinct week_portions, week_rupiah_saved, week_canteens, previous_week_portions
    from public.get_my_week_impact()$$,
  $$values (6, 42000::bigint, 2, 3)$$,
  'this week: 6 portions, Rp 42.000, 2 canteens; last week 3 portions'
);
select results_eq(
  $$select (day - week_start)::int, portions
    from public.get_my_week_impact() where portions > 0 order by day$$,
  $$values (0, 1), (2, 2), (4, 3)$$,
  'daily portions land on the right calendar days'
);
select results_eq(
  $$select canteen_name, portions_saved, rupiah_saved from public.get_my_impact_by_canteen()$$,
  $$values ('Zz Impact B'::text, 6, 36000::bigint), ('Zz Impact A'::text, 4, 32000::bigint)$$,
  'per-canteen totals are ordered by portions, with their own rupiah'
);
select results_eq(
  $$select quantity from public.get_my_recent_rescues(5)$$,
  $$values (3), (2), (1), (3), (1)$$,
  'recent rescues are the newest five, newest first'
);
select is(
  (select count(*)::int from public.get_my_recent_rescues(99)),
  5,
  'p_limit is clamped to the number of real rescues (and at most 20)'
);
select is(
  (select count(*)::int from public.get_my_recent_rescues(0)),
  1,
  'a zero limit is clamped up to one rescue'
);
select is(
  (select count(*)::int from public.get_my_recent_rescues(5)
    where listing_title = 'Listing A' and canteen_name = 'Zz Impact A'),
  3,
  'rescues keep their listing and canteen snapshot'
);

select is(public.set_my_weekly_goal(7), 7, 'a student can set a real weekly goal');
select is(
  (select weekly_goal_portions from public.get_my_impact_overview()),
  7,
  'the overview returns the saved goal'
);
select throws_ok('select public.set_my_weekly_goal(2)', 'P0001', 'VALIDATION_ERROR', 'goals below 3 are rejected');
select throws_ok('select public.set_my_weekly_goal(22)', 'P0001', 'VALIDATION_ERROR', 'goals above 21 are rejected');
select throws_ok('select public.set_my_weekly_goal(null)', 'P0001', 'VALIDATION_ERROR', 'a null goal is rejected');
select throws_ok(
  'update public.profiles set weekly_goal_portions = 5',
  '42501',
  null,
  'the goal column is not writable through the API; only the RPC may change it'
);
select results_eq(
  $$select p.portions_saved - b.portions_saved,
           p.rupiah_saved - b.rupiah_saved,
           p.students - b.students,
           p.canteens - b.canteens,
           p.portions_30d - b.portions_30d
    from public.get_campus_impact_summary() p, campus_before b$$,
  $$values (11, 76000::bigint, 2, 2, 10)$$,
  'campus summary adds every student: 11 portions, 2 students, 2 canteens, 10 in the last 30 days'
);
reset role;

-- ---------------------------------------------------------------------------
-- Student 2 sees only their own one portion.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d7100000-0000-4000-8000-000000000002","role":"authenticated"}';
select results_eq(
  'select portions_saved, rupiah_saved, picked_up_orders, canteens_helped from public.get_my_impact_overview()',
  $$values (1, 8000::bigint, 1, 1)$$,
  'S2 sees only their own picked-up order'
);
reset role;

-- ---------------------------------------------------------------------------
-- Canteen staff: no personal impact, no goal; campus aggregates stay aggregate-only.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d7100000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(
  (select count(*)::int from public.get_my_recent_rescues(5)),
  0,
  'canteen staff have no personal rescues'
);
select throws_ok(
  'select public.set_my_weekly_goal(7)',
  'P0001',
  'NOT_ALLOWED',
  'non-students cannot set a student goal'
);
select results_eq(
  $$select p.portions_saved - b.portions_saved, p.students - b.students, p.canteens - b.canteens
    from public.get_campus_impact_summary() p, campus_before b$$,
  $$values (11, 2, 2)$$,
  'staff see the same aggregate campus totals and no student identifiers'
);
reset role;

select * from finish();
rollback;
