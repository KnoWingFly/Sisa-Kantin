-- Abuse throttles, listing/order status machines, text and photo validation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(47);

-- Returns the error "<message>|<hint>" raised by a statement (null if none).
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
insert into public.canteens (id, name, is_active) values
  ('c3000000-0000-4000-8000-0000000000a1', 'Guard Canteen A', true),
  ('c3000000-0000-4000-8000-0000000000c1', 'Closed Canteen', false);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d3000000-0000-4000-8000-000000000001', 'busy@guard.test', '{"display_name":"Busy"}'),
  ('d3000000-0000-4000-8000-000000000002', 'noshow@guard.test', '{"display_name":"NoShow"}'),
  ('d3000000-0000-4000-8000-000000000003', 'staff@guard.test', '{"display_name":"Staff"}'),
  ('d3000000-0000-4000-8000-000000000004', 'churn@guard.test', '{"display_name":"Churn"}');
update public.profiles set role = 'canteen', canteen_id = 'c3000000-0000-4000-8000-0000000000a1'
  where id = 'd3000000-0000-4000-8000-000000000003';

insert into public.menu_items (id, canteen_id, name, normal_price, is_active) values
  ('e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'Item A', 20000, true),
  ('e3000000-0000-4000-8000-0000000000a2', 'c3000000-0000-4000-8000-0000000000a1', 'Item A2', 20000, true),
  ('e3000000-0000-4000-8000-0000000000c1', 'c3000000-0000-4000-8000-0000000000c1', 'Item C', 20000, true);

insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status) values
  ('f3000000-0000-4000-8000-000000000001', 'e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'Big', 100, 99, 10000, now() + interval '2 hours', 'active'),
  ('f3000000-0000-4000-8000-000000000002', 'e3000000-0000-4000-8000-0000000000c1', 'c3000000-0000-4000-8000-0000000000c1', 'Closed canteen', 5, 5, 10000, now() + interval '2 hours', 'active'),
  ('f3000000-0000-4000-8000-000000000003', 'e3000000-0000-4000-8000-0000000000a2', 'c3000000-0000-4000-8000-0000000000a1', 'Item off', 5, 5, 10000, now() + interval '2 hours', 'active'),
  ('f3000000-0000-4000-8000-000000000004', 'e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'Draft', 5, 5, 10000, now() + interval '2 hours', 'draft'),
  ('f3000000-0000-4000-8000-000000000005', 'e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'Expired', 5, 5, 10000, now() + interval '2 hours', 'expired'),
  ('f3000000-0000-4000-8000-000000000006', 'e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'Closed', 5, 5, 10000, now() + interval '2 hours', 'closed');
update public.menu_items set is_active = false where id = 'e3000000-0000-4000-8000-0000000000a2';

-- Busy: 10 orders today (cancelled so they do not count as active).
insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status)
select 'f3000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000001', 1, 20000, 10000,
       'BZ' || lpad(translate(g::text, '0123456789', 'ABCDEFGHJK'), 6, 'X'), 'cancelled'
from generate_series(1, 10) g;
-- NoShow: 3 expired orders this week (created 2 days ago so the daily cap is not hit).
insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status, created_at)
select 'f3000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000002', 1, 20000, 10000,
       'NS' || lpad(translate(g::text, '0123456789', 'ABCDEFGHJK'), 6, 'X'), 'expired', now() - interval '2 days'
from generate_series(1, 3) g;
-- Churn: 5 cancellations today plus one live order.
insert into public.orders (listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status)
select 'f3000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000004', 1, 20000, 10000,
       'CH' || lpad(translate(g::text, '0123456789', 'ABCDEFGHJK'), 6, 'X'), 'cancelled'
from generate_series(1, 5) g;
insert into public.orders (id, listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code)
values ('a3000000-0000-4000-8000-0000000000c1', 'f3000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000004', 1, 20000, 10000, 'CHLVE222');

-- ---------------------------------------------------------------------------
-- Privileges and publication
-- ---------------------------------------------------------------------------
select ok(has_function_privilege('authenticated', 'public.cancel_order(uuid)', 'EXECUTE'), 'signed-in users can cancel');
select ok(has_function_privilege('authenticated', 'public.create_listing(uuid, integer, integer, timestamptz, text, text, timestamptz, timestamptz)', 'EXECUTE'), 'signed-in users can call create_listing');
select ok(has_function_privilege('authenticated', 'public.get_my_orders()', 'EXECUTE'), 'signed-in users can read their orders');
select is(
  (select count(*)::int from pg_proc p, aclexplode(p.proacl) a
   where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and a.grantee = 0),
  0,
  'no public/private function is executable by PUBLIC'
);
select is(
  (select count(*)::int from pg_publication_tables
   where pubname = 'supabase_realtime' and tablename not in ('listings', 'notifications')),
  0,
  'Realtime publishes only listings and own-row notifications (never orders or pickup codes)'
);
select is((select count(*)::int from public.get_my_orders()), 0, 'without a user id get_my_orders returns nothing');
select ok(
  not (select prosecdef from pg_proc where oid = 'private.expire_overdue()'::regprocedure),
  'expire_overdue runs without definer rights'
);

-- ---------------------------------------------------------------------------
-- Student throttles (hints name the rule; the code stays LIMIT_REACHED)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(pg_temp.error_of($$select * from public.reserve_listing('f3000000-0000-4000-8000-000000000001', 1)$$), 'LIMIT_REACHED|DAILY_ORDERS', 'more than 10 orders a day is throttled');
select is(pg_temp.error_of($$select * from public.reserve_listing('f3000000-0000-4000-8000-000000000001', 4)$$), 'LIMIT_REACHED|PORTIONS_PER_ORDER', 'portion limit carries its own hint');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is(pg_temp.error_of($$select * from public.reserve_listing('f3000000-0000-4000-8000-000000000001', 1)$$), 'LIMIT_REACHED|NO_SHOWS', '3 no-shows in a week blocks new reservations');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000004","role":"authenticated"}';
select is(pg_temp.error_of($$select public.cancel_order('a3000000-0000-4000-8000-0000000000c1')$$), 'LIMIT_REACHED|DAILY_CANCELS', 'more than 5 cancellations a day is throttled');
select is(pg_temp.error_of($$select * from public.reserve_listing('f3000000-0000-4000-8000-000000000002', 1)$$), 'LISTING_CLOSED|', 'a listing of an inactive canteen cannot be reserved');
select is(pg_temp.error_of($$select * from public.reserve_listing('f3000000-0000-4000-8000-000000000003', 1)$$), 'LISTING_CLOSED|', 'a listing of an inactive menu item cannot be reserved');
select is(
  (select id from public.get_my_orders() limit 1),
  'a3000000-0000-4000-8000-0000000000c1'::uuid,
  'the live order is listed first even when newer orders exist'
);
reset role;
select is((select status::text from public.orders where id = 'a3000000-0000-4000-8000-0000000000c1'), 'reserved', 'throttled cancel left the order reserved');
select is((select quantity_available from public.listings where id = 'f3000000-0000-4000-8000-000000000002'), 5, 'rejected reservation did not touch stock');

-- ---------------------------------------------------------------------------
-- Listing status machine (applies to every writer)
-- ---------------------------------------------------------------------------
select throws_ok($$update public.listings set status = 'active' where id = 'f3000000-0000-4000-8000-000000000005'$$, 'P0001', 'INVALID_STATUS', 'expired -> active is illegal');
select throws_ok($$update public.listings set status = 'active' where id = 'f3000000-0000-4000-8000-000000000006'$$, 'P0001', 'INVALID_STATUS', 'closed -> active is illegal');
select throws_ok($$update public.listings set status = 'draft' where id = 'f3000000-0000-4000-8000-000000000001'$$, 'P0001', 'INVALID_STATUS', 'active -> draft is illegal');
select throws_ok($$update public.listings set canteen_id = 'c3000000-0000-4000-8000-0000000000c1' where id = 'f3000000-0000-4000-8000-000000000004'$$, 'P0001', 'INVALID_INPUT', 'a listing cannot move to another canteen');
select lives_ok($$update public.listings set status = 'active' where id = 'f3000000-0000-4000-8000-000000000004'$$, 'draft -> active is allowed');
select lives_ok($$update public.listings set status = 'closed' where id = 'f3000000-0000-4000-8000-000000000004'$$, 'active -> closed is allowed');

-- ---------------------------------------------------------------------------
-- Order status machine: everything out of picked_up / expired is illegal
-- ---------------------------------------------------------------------------
insert into public.orders (id, listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code, status, picked_up_at)
values ('a3000000-0000-4000-8000-0000000000e1', 'f3000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000002', 1, 20000, 10000, 'PCKED222', 'picked_up', now());
select throws_ok($$update public.orders set status = 'reserved', picked_up_at = null where id = 'a3000000-0000-4000-8000-0000000000e1'$$, 'P0001', 'INVALID_STATUS', 'picked_up -> reserved is illegal');
select throws_ok($$update public.orders set status = 'cancelled', picked_up_at = null where id = 'a3000000-0000-4000-8000-0000000000e1'$$, 'P0001', 'INVALID_STATUS', 'picked_up -> cancelled is illegal');
select throws_ok($$update public.orders set status = 'expired', picked_up_at = null where id = 'a3000000-0000-4000-8000-0000000000e1'$$, 'P0001', 'INVALID_STATUS', 'picked_up -> expired is illegal');
select throws_ok($$update public.orders set status = 'reserved' where pickup_code = 'NSXXXXXB'$$, 'P0001', 'INVALID_STATUS', 'expired -> reserved is illegal');
select throws_ok($$update public.orders set status = 'picked_up', picked_up_at = now() where pickup_code = 'NSXXXXXB'$$, 'P0001', 'INVALID_STATUS', 'expired -> picked_up is illegal');
select throws_ok(
  $$update public.orders set status = 'reserved' where pickup_code = 'NSXXXXXB'$$,
  'P0001', 'INVALID_STATUS', 'transition errors carry no internal detail'
);

-- ---------------------------------------------------------------------------
-- Listing text and photo rules
-- ---------------------------------------------------------------------------
select throws_ok(
  E'insert into public.listings (menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline) values (''e3000000-0000-4000-8000-0000000000a1'', ''c3000000-0000-4000-8000-0000000000a1'', ''bad\u202Etitle'', 1, 1, 1000, now() + interval ''1 hour'')',
  '23514', null, 'titles with bidi characters violate the constraint'
);
select throws_ok(
  E'insert into public.listings (menu_item_id, canteen_id, title, description, quantity_total, quantity_available, discount_price, pickup_deadline) values (''e3000000-0000-4000-8000-0000000000a1'', ''c3000000-0000-4000-8000-0000000000a1'', ''ok'', E''a\\n\\n\\n\\nb'', 1, 1, 1000, now() + interval ''1 hour'')',
  '23514', null, 'descriptions with runs of blank lines violate the constraint'
);
select throws_ok(
  $$insert into public.listings (menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, photo_path) values ('e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'ok', 1, 1, 1000, now() + interval '1 hour', 'c3000000-0000-4000-8000-0000000000a1/..')$$,
  '23514', null, 'a dot-only photo name is rejected'
);
select throws_ok(
  $$insert into public.listings (menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, photo_path) values ('e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'ok', 1, 1, 1000, now() + interval '1 hour', 'c3000000-0000-4000-8000-0000000000a1/photo')$$,
  '23514', null, 'a photo path needs an image extension'
);

insert into storage.objects (bucket_id, name) values ('listing-photos', 'c3000000-0000-4000-8000-0000000000a1/real.jpg');
-- The listing photo comes from the menu item; point it at an object that does not exist.
update public.menu_items set photo_path = 'c3000000-0000-4000-8000-0000000000a1/menu/missing.jpg'
  where id = 'e3000000-0000-4000-8000-0000000000a1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(
  pg_temp.error_of($$select public.create_listing('e3000000-0000-4000-8000-0000000000a1', 3, 10000, now() + interval '1 hour')$$),
  'INVALID_INPUT|PHOTO_MISSING', 'the photo must exist in storage'
);
select is(
  pg_temp.error_of($$select public.create_listing('e3000000-0000-4000-8000-0000000000a1', 3, 10000, now() + interval '5 minutes')$$),
  'INVALID_INPUT|DEADLINE_TOO_SOON', 'the deadline must be at least 10 minutes away'
);
select is(
  -- Cooked a few minutes ahead with the longest shelf life, so only the 24-hour cap can fail.
  pg_temp.error_of($$select public.create_listing('e3000000-0000-4000-8000-0000000000a1', 3, 10000,
    now() + interval '24 hours 2 minutes', null, null, now() + interval '4 minutes', now() + interval '24 hours 4 minutes')$$),
  'INVALID_INPUT|DEADLINE_TOO_FAR', 'the deadline must be within 24 hours'
);
select is(
  pg_temp.error_of($$select public.create_listing('e3000000-0000-4000-8000-0000000000a2', 3, 10000, now() + interval '1 hour')$$),
  'INVALID_INPUT|MENU_ITEM_INACTIVE', 'inactive items carry their own hint'
);
reset role;
update public.menu_items set photo_path = 'c3000000-0000-4000-8000-0000000000a1/real.jpg'
  where id = 'e3000000-0000-4000-8000-0000000000a1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok(
  E'select public.create_listing(''e3000000-0000-4000-8000-0000000000a1'', 3, 10000, now() + interval ''1 hour'', E''\\u202E Nasi\\u0007 Spesial '', E''Enak\\r\\n\\n\\n\\n\\u200BPedas'')',
  'create_listing accepts and cleans messy text with a real photo'
);
reset role;
select is(
  (select title from public.listings where photo_path = 'c3000000-0000-4000-8000-0000000000a1/real.jpg'),
  'Nasi Spesial',
  'control and bidi characters are stripped from the title'
);
select is(
  (select description from public.listings where photo_path = 'c3000000-0000-4000-8000-0000000000a1/real.jpg'),
  E'Enak\n\nPedas',
  'description keeps at most one blank line and drops zero-width characters'
);

-- Active-listing cap: fill the canteen up to 50 active listings.
insert into public.listings (menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status)
select 'e3000000-0000-4000-8000-0000000000a1', 'c3000000-0000-4000-8000-0000000000a1', 'Filler ' || g, 1, 1, 1000, now() + interval '3 hours', 'active'
from generate_series(1, 50 - (select count(*)::int from public.listings where canteen_id = 'c3000000-0000-4000-8000-0000000000a1' and status = 'active' and pickup_deadline > now())) g;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(
  pg_temp.error_of($$select public.create_listing('e3000000-0000-4000-8000-0000000000a1', 3, 10000, now() + interval '1 hour')$$),
  'LIMIT_REACHED|ACTIVE_LISTINGS', 'a canteen can have at most 50 active listings'
);
reset role;

-- Expiry still works with the listing status machine.
update public.listings set pickup_deadline = now() - interval '1 second' where id = 'f3000000-0000-4000-8000-000000000001';
select lives_ok('select private.expire_overdue()', 'expiry runs under the listing status machine');
select is((select status::text from public.listings where id = 'f3000000-0000-4000-8000-000000000001'), 'expired', 'overdue listing expired');
select is((select status::text from public.orders where id = 'a3000000-0000-4000-8000-0000000000c1'), 'expired', 'overdue live order expired');
select is((select quantity_available from public.listings where id = 'f3000000-0000-4000-8000-000000000001'), 100, 'the live order''s portion was returned exactly once');
select is(private.expire_overdue(), 0, 'second run changes nothing');

select is(
  (select count(*)::int from public.listings where status = 'active' and description ~ E'\n{3,}'),
  0,
  'no active listing has runs of blank lines'
);
select ok(true, 'guards suite completed');

select * from finish();
rollback;
