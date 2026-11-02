-- confirm_pickup, daily-log upsert, today's summary, cross-canteen isolation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(49);

create function pg_temp.error_of(p_sql text) returns text language plpgsql as $$
declare
  v_msg text;
  v_hint text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_msg = message_text, v_hint = pg_exception_hint;
  return v_msg || '|' || coalesce(v_hint, '');
end;
$$;
grant execute on function pg_temp.error_of(text) to authenticated;

-- Fixtures ------------------------------------------------------------------
insert into public.canteens (id, name) values
  ('c4000000-0000-4000-8000-0000000000a1', 'Tools Canteen A'),
  ('c4000000-0000-4000-8000-0000000000b1', 'Tools Canteen B');
insert into auth.users (id, email, raw_user_meta_data) values
  ('d4000000-0000-4000-8000-000000000001', 'stu@tools.test', '{"display_name":"Stu"}'),
  ('d4000000-0000-4000-8000-000000000003', 'staff.a@tools.test', '{"display_name":"Staff A"}'),
  ('d4000000-0000-4000-8000-000000000004', 'staff.b@tools.test', '{"display_name":"Staff B"}');
update public.profiles set role = 'canteen', canteen_id = 'c4000000-0000-4000-8000-0000000000a1'
  where id = 'd4000000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'c4000000-0000-4000-8000-0000000000b1'
  where id = 'd4000000-0000-4000-8000-000000000004';

insert into public.menu_items (id, canteen_id, name, normal_price, is_active) values
  ('e4000000-0000-4000-8000-0000000000a1', 'c4000000-0000-4000-8000-0000000000a1', 'Nasi A', 20000, true),
  ('e4000000-0000-4000-8000-0000000000a2', 'c4000000-0000-4000-8000-0000000000a1', 'Mie A', 15000, true),
  ('e4000000-0000-4000-8000-0000000000a3', 'c4000000-0000-4000-8000-0000000000a1', 'Old A', 15000, false),
  ('e4000000-0000-4000-8000-0000000000b1', 'c4000000-0000-4000-8000-0000000000b1', 'Nasi B', 20000, true);

insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status) values
  ('f4000000-0000-4000-8000-0000000000a1', 'e4000000-0000-4000-8000-0000000000a1', 'c4000000-0000-4000-8000-0000000000a1', 'Open A', 10, 4, 12000, now() + interval '2 hours', 'active'),
  ('f4000000-0000-4000-8000-0000000000a2', 'e4000000-0000-4000-8000-0000000000a1', 'c4000000-0000-4000-8000-0000000000a1', 'Late A', 5, 4, 12000, now() + interval '2 hours', 'active'),
  ('f4000000-0000-4000-8000-0000000000a3', 'e4000000-0000-4000-8000-0000000000a2', 'c4000000-0000-4000-8000-0000000000a1', 'Draft A', 5, 5, 9000, now() + interval '2 hours', 'draft'),
  ('f4000000-0000-4000-8000-0000000000b1', 'e4000000-0000-4000-8000-0000000000b1', 'c4000000-0000-4000-8000-0000000000b1', 'Open B', 5, 4, 12000, now() + interval '2 hours', 'active');

insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status) values
  ('f4000000-0000-4000-8000-0000000000a1', 'd4000000-0000-4000-8000-000000000001', 2, 20000, 12000, 'TAAAAAA2', 'reserved'),
  ('f4000000-0000-4000-8000-0000000000a1', 'd4000000-0000-4000-8000-000000000001', 1, 20000, 12000, 'TAAAAAA3', 'cancelled'),
  ('f4000000-0000-4000-8000-0000000000a1', 'd4000000-0000-4000-8000-000000000001', 1, 20000, 12000, 'TAAAAAA4', 'expired'),
  ('f4000000-0000-4000-8000-0000000000a2', 'd4000000-0000-4000-8000-000000000001', 1, 20000, 12000, 'TAAAAAA5', 'reserved'),
  ('f4000000-0000-4000-8000-0000000000b1', 'd4000000-0000-4000-8000-000000000001', 1, 20000, 12000, 'TBBBBBB2', 'reserved');
-- "Late A" is overdue but the expiry job has not run yet.
update public.listings set pickup_deadline = now() - interval '1 minute' where id = 'f4000000-0000-4000-8000-0000000000a2';

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.confirm_pickup(text)', 'EXECUTE'), 'anon cannot confirm pickups');
select ok(not has_function_privilege('anon', 'public.upsert_daily_logs(date, jsonb)', 'EXECUTE'), 'anon cannot log production');
select ok(not has_function_privilege('anon', 'public.get_canteen_today_summary()', 'EXECUTE'), 'anon cannot read summaries');
select ok(has_function_privilege('authenticated', 'public.confirm_pickup(text)', 'EXECUTE'), 'signed-in users may call confirm_pickup (role checked inside)');

-- ---------------------------------------------------------------------------
-- confirm_pickup as canteen A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d4000000-0000-4000-8000-000000000003","role":"authenticated"}';

select throws_ok(
  $$update public.orders set status = 'picked_up', picked_up_at = now()
    where listing_id = 'f4000000-0000-4000-8000-0000000000a1' and status = 'reserved'$$,
  '42501',
  null,
  'canteen staff cannot bypass confirm_pickup by updating order status directly'
);
select is(pg_temp.error_of($$select * from public.confirm_pickup('ZZZZZZZ2')$$), 'INVALID_CODE|', 'an unknown code is rejected');
select is(pg_temp.error_of($$select * from public.confirm_pickup('TBBBBBB2')$$), 'INVALID_CODE|', 'another canteen''s code looks exactly like a wrong code');
select is(pg_temp.error_of($$select * from public.confirm_pickup('TAAAAAA')$$), 'INVALID_CODE|', 'a too-short code is rejected');
select is(pg_temp.error_of($$select * from public.confirm_pickup('TAAAAAA0')$$), 'INVALID_CODE|', 'a code with an ambiguous character is rejected');
select is(pg_temp.error_of($$select * from public.confirm_pickup(null)$$), 'INVALID_CODE|', 'a null code is rejected');
select is(pg_temp.error_of($$select * from public.confirm_pickup('TAAAAAA3')$$), 'INVALID_STATUS|', 'a cancelled order cannot be picked up');
select is(pg_temp.error_of($$select * from public.confirm_pickup('TAAAAAA4')$$), 'DEADLINE_PASSED|', 'an expired order cannot be picked up');
select is(pg_temp.error_of($$select * from public.confirm_pickup('TAAAAAA5')$$), 'DEADLINE_PASSED|', 'an overdue reserved order cannot be picked up');
select is(
  (select total_due from public.confirm_pickup(' taaa-aaa2 ')),
  24000,
  'lowercase codes with spaces and dashes are normalised; total due is quantity x discount'
);
select is(pg_temp.error_of($$select * from public.confirm_pickup('TAAAAAA2')$$), 'ALREADY_PICKED_UP|', 'confirming a code twice fails with a stable error');
reset role;

select is((select status::text from public.orders where pickup_code = 'TAAAAAA2'), 'picked_up', 'the order is picked up');
select ok((select picked_up_at is not null from public.orders where pickup_code = 'TAAAAAA2'), 'picked_up_at is set');
select is(
  (select picked_up from public.daily_logs
   where menu_item_id = 'e4000000-0000-4000-8000-0000000000a1' and log_date = private.today_jakarta()),
  2,
  'confirming a pickup records its portions in the daily log'
);
select is((select status::text from public.orders where pickup_code = 'TBBBBBB2'), 'reserved', 'canteen B order untouched');
select is((select quantity_available from public.listings where id = 'f4000000-0000-4000-8000-0000000000a1'), 4, 'pickup does not change stock');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d4000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(pg_temp.error_of($$select * from public.confirm_pickup('TBBBBBB2')$$), 'NOT_ALLOWED|', 'students cannot confirm pickups (not even their own)');
reset role;

-- ---------------------------------------------------------------------------
-- upsert_daily_logs as canteen A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d4000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(
  public.upsert_daily_logs(private.today_jakarta(),
    '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":30,"sold":25},
      {"menu_item_id":"e4000000-0000-4000-8000-0000000000a2","produced":20,"sold":20}]'::jsonb),
  2,
  'a batch of two items is logged'
);
select is(
  public.upsert_daily_logs(private.today_jakarta(),
    '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":32,"sold":24}]'::jsonb),
  1,
  'logging the same item again updates it'
);
select is(
  (select produced || '/' || sold || '/' || leftover from public.daily_logs
   where menu_item_id = 'e4000000-0000-4000-8000-0000000000a1' and log_date = private.today_jakarta()),
  '32/24/6',
  'the update replaced produced and sold; confirmed pickups are deducted from leftover'
);
select is(
  (select picked_up from public.daily_logs
   where menu_item_id = 'e4000000-0000-4000-8000-0000000000a1' and log_date = private.today_jakarta()),
  2,
  'editing the daily log preserves confirmed pickup portions'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":5,"sold":6}]')$$),
  'INVALID_INPUT|SOLD_GT_PRODUCED', 'sold cannot exceed produced'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":-1,"sold":0}]')$$),
  'INVALID_INPUT|', 'negative numbers are rejected'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":2.5,"sold":0}]')$$),
  'INVALID_INPUT|', 'non-integers are rejected'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"not-a-uuid","produced":1,"sold":0}]')$$),
  'INVALID_INPUT|', 'malformed ids are rejected'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":1,"sold":0},{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":2,"sold":0}]')$$),
  'INVALID_INPUT|DUPLICATE_ITEM', 'an item can appear only once per batch'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000b1","produced":1,"sold":0}]')$$),
  'NOT_ALLOWED|', 'canteen A cannot log canteen B items'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta() + 1, '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":1,"sold":0}]')$$),
  'INVALID_INPUT|LOG_DATE', 'future dates are rejected'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta() - 8, '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":1,"sold":0}]')$$),
  'INVALID_INPUT|LOG_DATE', 'dates more than 7 days back are rejected'
);
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[]')$$),
  'INVALID_INPUT|', 'an empty batch is rejected'
);
select is(
  (select logged_items || '/' || produced || '/' || leftover || '/' || reserved_portions || '/' || picked_up_portions
   from public.get_canteen_today_summary()),
  '2/52/6/1/2',
  'today summary counts only canteen A (2 logged, 52 produced, 6 left, 1 reserved, 2 picked up)'
);
reset role;
select ok(
  not (select bool_or(is_simulated) from public.daily_logs where menu_item_id in ('e4000000-0000-4000-8000-0000000000a1', 'e4000000-0000-4000-8000-0000000000a2')),
  'staff-entered logs are never flagged simulated'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"d4000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(
  pg_temp.error_of($$select public.upsert_daily_logs(private.today_jakarta(), '[{"menu_item_id":"e4000000-0000-4000-8000-0000000000a1","produced":1,"sold":0}]')$$),
  'NOT_ALLOWED|', 'students cannot log production'
);
reset role;

-- ---------------------------------------------------------------------------
-- Cross-canteen isolation (canteen B looking at canteen A)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d4000000-0000-4000-8000-000000000004","role":"authenticated"}';
select is_empty($$select 1 from public.daily_logs dl join public.menu_items m on m.id = dl.menu_item_id where m.canteen_id = 'c4000000-0000-4000-8000-0000000000a1'$$, 'canteen B cannot read canteen A daily logs');
select is_empty($$select 1 from public.menu_items where id = 'e4000000-0000-4000-8000-0000000000a3'$$, 'canteen B cannot read canteen A inactive menu items');
select is_empty($$select 1 from public.listings where id = 'f4000000-0000-4000-8000-0000000000a3'$$, 'canteen B cannot read canteen A draft listings');
select is_empty($$select 1 from public.orders o join public.listings l on l.id = o.listing_id where l.canteen_id = 'c4000000-0000-4000-8000-0000000000a1'$$, 'canteen B cannot read canteen A orders');
update public.menu_items set normal_price = 1 where id = 'e4000000-0000-4000-8000-0000000000a1';
select throws_ok($$update public.daily_logs set produced = 999 where menu_item_id = 'e4000000-0000-4000-8000-0000000000a1'$$, '42501', null, 'canteen B cannot update daily logs directly');
select throws_ok($$delete from public.menu_items where id = 'e4000000-0000-4000-8000-0000000000b1'$$, '42501', null, 'menu items cannot be hard-deleted');
select throws_ok($$update public.menu_items set canteen_id = 'c4000000-0000-4000-8000-0000000000a1' where id = 'e4000000-0000-4000-8000-0000000000b1'$$, '42501', null, 'a menu item cannot be moved to another canteen');
select throws_ok(E'insert into public.menu_items (canteen_id, name, normal_price) values (''c4000000-0000-4000-8000-0000000000b1'', ''Bad\u202Ename'', 1000)', '23514', null, 'menu names cannot contain bidi characters');
select lives_ok($$update public.menu_items set name = 'Nasi B Spesial', normal_price = 21000, is_active = false where id = 'e4000000-0000-4000-8000-0000000000b1'$$, 'canteen B can edit and deactivate its own items');
select is(
  (select listed_portions || '/' || reserved_portions from public.get_canteen_today_summary()),
  '5/1',
  'canteen B summary counts only its own listings and orders'
);
reset role;
select is((select normal_price from public.menu_items where id = 'e4000000-0000-4000-8000-0000000000a1'), 20000, 'canteen B could not change canteen A prices');
select is((select produced from public.daily_logs where menu_item_id = 'e4000000-0000-4000-8000-0000000000a1' and log_date = private.today_jakarta()), 32, 'canteen B could not change canteen A logs');

select * from finish();
rollback;
