-- Follow-up 2 and 3 RPCs: search, canteen menu, bookmarks and their notification, categories,
-- Penawaran edit/remove/lists, pickup history, notification inbox, reminders and cleanup,
-- admin sales. Happy and sad paths for each role.
begin;
create extension if not exists pgtap with schema extensions;
select plan(112);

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
-- X: canteen with staff and two menus. Y: other canteen with three open offers (LY1..LY3).
-- S1, S2: students. S3: student for the bookmark limit. Staff X, staff Y, an admin.
insert into public.canteens (id, name, location, login_id) values
  ('c1200000-0000-4000-8000-00000000000a', 'Zzfu Kantin X', 'Lt 1', 'zzfu-x'),
  ('c1200000-0000-4000-8000-00000000000b', 'Zzfu Kantin Y', 'Lt 2', 'zzfu-y');
insert into auth.users (id, email, raw_user_meta_data) values
  ('d1200000-0000-4000-8000-000000000001', 's1@fu.test', '{"display_name":"Siswa Satu"}'),
  ('d1200000-0000-4000-8000-000000000002', 's2@fu.test', '{"display_name":"Siswa Dua"}'),
  ('d1200000-0000-4000-8000-000000000003', 'x@fu.test', '{"display_name":"Staf X"}'),
  ('d1200000-0000-4000-8000-000000000004', 'y@fu.test', '{"display_name":"Staf Y"}'),
  ('d1200000-0000-4000-8000-000000000005', 'adm@fu.test', '{"display_name":"Admin"}'),
  ('d1200000-0000-4000-8000-000000000006', 's3@fu.test', '{"display_name":"Siswa Tiga"}');
update public.profiles set role = 'canteen', canteen_id = 'c1200000-0000-4000-8000-00000000000a'
  where id = 'd1200000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'c1200000-0000-4000-8000-00000000000b'
  where id = 'd1200000-0000-4000-8000-000000000004';
update public.profiles set role = 'admin' where id = 'd1200000-0000-4000-8000-000000000005';
insert into public.menu_items (id, canteen_id, name, normal_price, category) values
  ('e1200000-0000-4000-8000-000000000001', 'c1200000-0000-4000-8000-00000000000a', 'Zzfu Nasi Goreng', 20000, 'Nasi'),
  ('e1200000-0000-4000-8000-000000000002', 'c1200000-0000-4000-8000-00000000000a', 'Zzfu Es Teh', 8000, 'Minuman'),
  ('e1200000-0000-4000-8000-000000000003', 'c1200000-0000-4000-8000-00000000000b', 'Zzfu Mie Ayam', 15000, 'Mie');
insert into public.listings (id, menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status) values
  ('f1200000-0000-4000-8000-0000000000b1', 'e1200000-0000-4000-8000-000000000003', 'c1200000-0000-4000-8000-00000000000b', 'LY1', 9, 9, 9000, now() + interval '3 hours', 'active'),
  ('f1200000-0000-4000-8000-0000000000b2', 'e1200000-0000-4000-8000-000000000003', 'c1200000-0000-4000-8000-00000000000b', 'LY2', 9, 9, 9000, now() + interval '3 hours', 'active'),
  ('f1200000-0000-4000-8000-0000000000b3', 'e1200000-0000-4000-8000-000000000003', 'c1200000-0000-4000-8000-00000000000b', 'LY3', 9, 9, 9000, now() + interval '3 hours', 'active');
select set_config('fu.nasi_x', (select id::text from public.menu_categories
  where canteen_id = 'c1200000-0000-4000-8000-00000000000a' and slug = 'nasi'), true);
select set_config('fu.mie_y', (select id::text from public.menu_categories
  where canteen_id = 'c1200000-0000-4000-8000-00000000000b' and slug = 'mie'), true);

-- ---------------------------------------------------------------------------
-- Student: search and canteen menu
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.search_canteens('ZZFU kantin')), 2, 'search matches canteen names case-insensitively');
select is((select name from public.search_canteens('zzfu nasi')), 'Zzfu Kantin X', 'search matches menu names');
select ok((select matched_menus @> array['Zzfu Nasi Goreng'] from public.search_canteens('zzfu nasi')), 'a menu match lists the matched menu');
select is((select name from public.search_canteens('zzfu') limit 1), 'Zzfu Kantin Y', 'canteens with open offers come first');
select is((select open_listing_count from public.search_canteens('zzfu') where name = 'Zzfu Kantin Y'), 3, 'open offers are counted');
select is((select count(*)::int from public.search_canteens('zzfu', current_setting('fu.nasi_x')::uuid)), 1, 'a default category filter matches its slug');
select is((select name from public.search_canteens('zzfu', current_setting('fu.mie_y')::uuid)), 'Zzfu Kantin Y', 'the slug filter works across canteens');
select is((select count(*)::int from public.search_canteens('%')), 0, '% is matched literally');
select is((select count(*)::int from public.search_canteens('_')), 0, '_ is matched literally');
select is((select count(*)::int from public.search_canteens('qwertyzzz')), 0, 'no match returns no rows');
select is(pg_temp.error_of($$select * from public.search_canteens(repeat('a', 61))$$), 'INVALID_INPUT|QUERY_TOO_LONG', 'queries over 60 characters are rejected');
select is(pg_temp.error_of($$select * from public.search_canteens(null, null, false, 100, 0)$$), 'INVALID_INPUT|', 'a page over 50 rows is rejected');
select is((select count(*)::int from public.student_canteen_menu('c1200000-0000-4000-8000-00000000000a', null, 30, 0)), 2, 'Semua menu lists every visible menu');
select is((select listing_id from public.student_canteen_menu('c1200000-0000-4000-8000-00000000000a', null, 30, 0) where id = 'e1200000-0000-4000-8000-000000000001'), null, 'a menu without an offer has no listing');
select is(pg_temp.error_of($$select * from public.student_canteen_menu('c1200000-0000-4000-8000-0000000000ff', null, 30, 0)$$), 'CANTEEN_NOT_FOUND|', 'an unknown canteen is rejected');

-- ---------------------------------------------------------------------------
-- Student: bookmarks
-- ---------------------------------------------------------------------------
select is(public.toggle_bookmark('e1200000-0000-4000-8000-000000000001'), true, 'bookmarking returns true');
select is(public.toggle_bookmark('e1200000-0000-4000-8000-000000000001'), false, 'toggling again removes it');
select is(public.toggle_bookmark('e1200000-0000-4000-8000-000000000001'), true, 'and adds it back');
select is(pg_temp.error_of($$select public.toggle_bookmark('e1200000-0000-4000-8000-0000000000ff')$$), 'NOT_FOUND|', 'an unknown menu cannot be bookmarked');
select is(split_part(pg_temp.error_of($$insert into public.menu_bookmarks (user_id, menu_item_id) values ('d1200000-0000-4000-8000-000000000001', 'e1200000-0000-4000-8000-000000000002')$$), '|', 1), 'permission denied for table menu_bookmarks', 'bookmarks are only inserted through toggle_bookmark');
select is((select count(*)::int from public.student_favorite_menus()), 1, 'Favorit lists the bookmarked menu');
select is((select is_bookmarked from public.student_canteen_menu('c1200000-0000-4000-8000-00000000000a', null, 30, 0) where id = 'e1200000-0000-4000-8000-000000000001'), true, 'Semua menu shows the heart state');
select is((select count(*)::int from public.search_canteens(null, null, true, 20, 0)), 1, 'the Favorit filter keeps canteens with bookmarked menus');
select is((select count(*)::int from public.menu_bookmarks), 1, 'students see their own bookmarks');

set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.menu_bookmarks), 0, 'students never see other students'' bookmarks');

set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(pg_temp.error_of($$select * from public.search_canteens('x')$$), 'NOT_ALLOWED|', 'canteen staff cannot use student search');
select is(pg_temp.error_of($$select public.toggle_bookmark('e1200000-0000-4000-8000-000000000001')$$), 'NOT_ALLOWED|', 'canteen staff cannot bookmark');
select is(pg_temp.error_of($$select * from public.student_favorite_menus()$$), 'NOT_ALLOWED|', 'canteen staff have no Favorit');

-- Bookmark limit: 50 visible menus.
reset role;
insert into public.menu_items (canteen_id, name, normal_price, category)
select 'c1200000-0000-4000-8000-00000000000a', 'Zzfu Limit ' || g, 10000, 'Nasi' from generate_series(1, 51) g;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000006","role":"authenticated"}';
select is((select count(*)::int from (
  select public.toggle_bookmark(m.id) from public.menu_items m
  where m.name like 'Zzfu Limit %' and m.name <> 'Zzfu Limit 51') s), 50, 'a student can bookmark 50 menus');
select is(pg_temp.error_of($$select public.toggle_bookmark((select id from public.menu_items where name = 'Zzfu Limit 51'))$$), 'BOOKMARK_LIMIT|', 'the 51st bookmark is refused');

-- ---------------------------------------------------------------------------
-- Canteen: categories
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.canteen_categories() where is_default), 5, 'each canteen has five default categories');
select ok(public.add_menu_category('Promo') is not null, 'a custom category can be added');
select is(pg_temp.error_of($$select public.add_menu_category('PROMO')$$), 'CATEGORY_EXISTS|', 'names are unique ignoring case');
select is(pg_temp.error_of($$select public.add_menu_category('A')$$), 'CATEGORY_NAME_INVALID|', 'names need at least 2 characters');
select is(pg_temp.error_of($$select public.add_menu_category(repeat('b', 25))$$), 'CATEGORY_NAME_INVALID|', 'names have at most 24 characters');
select is((select count(public.add_menu_category('Kat ' || g))::int from generate_series(1, 11) g), 11, 'up to 12 custom categories');
select is(pg_temp.error_of($$select public.add_menu_category('Kat 99')$$), 'CATEGORY_LIMIT|', 'the 13th custom category is refused');
select is(pg_temp.error_of($$select public.delete_menu_category((select id from public.canteen_categories() where is_default limit 1))$$), 'CATEGORY_DEFAULT_LOCKED|', 'default categories cannot be deleted');
select is(pg_temp.error_of($$select public.delete_menu_category(current_setting('fu.mie_y')::uuid)$$), 'CATEGORY_NOT_FOUND|', 'another canteen''s category cannot be deleted');
reset role;
update public.menu_items set category_id = (select id from public.menu_categories
  where canteen_id = 'c1200000-0000-4000-8000-00000000000a' and name = 'Promo')
  where id = 'e1200000-0000-4000-8000-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(pg_temp.error_of($$select public.delete_menu_category((select id from public.canteen_categories() where name = 'Promo'))$$), 'CATEGORY_IN_USE|', 'a category used by a menu cannot be deleted');
select is(pg_temp.error_of($$select public.delete_menu_category((select id from public.canteen_categories() where name = 'Kat 1'))$$), null, 'an unused custom category can be deleted');

-- ---------------------------------------------------------------------------
-- Canteen: create listing (L1) and Penawaran lists
-- ---------------------------------------------------------------------------
select ok(set_config('fu.l1', public.create_listing('e1200000-0000-4000-8000-000000000001', 5, 12000, now() + interval '2 hours')::text, true) is not null, 'a valid offer is created');
select is(pg_temp.error_of($$select public.create_listing('e1200000-0000-4000-8000-000000000001', 5, 20000, now() + interval '2 hours')$$), 'INVALID_PRICE|', 'the price must be under the normal price');
select is(pg_temp.error_of($$select public.create_listing('e1200000-0000-4000-8000-000000000001', 0, 12000, now() + interval '2 hours')$$), 'INVALID_QUANTITY|', 'the quantity must be positive');
select is(pg_temp.error_of($$select public.create_listing('e1200000-0000-4000-8000-000000000001', 5, 12000, now() - interval '5 minutes')$$), 'DEADLINE_PASSED|', 'the deadline cannot be in the past');
select is(pg_temp.error_of($$select public.create_listing('e1200000-0000-4000-8000-000000000001', 5, 12000, now() + interval '3 hours', null, null, now(), now() + interval '2 hours')$$), 'INVALID_INPUT|DEADLINE_AFTER_CONSUME_BY', 'the deadline cannot pass Habiskan sebelum');
select is(pg_temp.error_of($$select public.create_listing('e1200000-0000-4000-8000-000000000003', 5, 9000, now() + interval '2 hours')$$), 'NOT_ALLOWED|', 'another canteen''s menu cannot be offered');
select is((select title from public.listings where id = current_setting('fu.l1')::uuid), 'Zzfu Nasi Goreng', 'the title defaults to the menu name');
select is((select count(*)::int from public.canteen_list_listings('active') where id = current_setting('fu.l1')::uuid), 1, 'Aktif lists the open offer');
select is((select count(*)::int from public.canteen_list_listings('history') where id = current_setting('fu.l1')::uuid), 0, 'Riwayat does not');
select is(pg_temp.error_of($$select * from public.canteen_list_listings('bogus')$$), 'INVALID_INPUT|', 'an unknown filter is rejected');
select is(pg_temp.error_of($$select public.delete_menu_item('e1200000-0000-4000-8000-000000000001')$$), 'MENU_HAS_ACTIVE_LISTING|', 'a menu with an open offer cannot be deleted');

set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.canteen_list_listings('active') where id = current_setting('fu.l1')::uuid), 0, 'other canteens do not see the offer in Penawaran');
select is(pg_temp.error_of($$select public.update_listing(current_setting('fu.l1')::uuid, 10000, 5, now() + interval '2 hours', now(), now() + interval '4 hours')$$), 'NOT_ALLOWED|', 'other canteens cannot edit it');
select is(pg_temp.error_of($$select public.remove_listing(current_setting('fu.l1')::uuid)$$), 'NOT_ALLOWED|', 'other canteens cannot remove it');

-- ---------------------------------------------------------------------------
-- Bookmark notification
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.list_notifications(50, null) where type = 'bookmarked_menu_listed'), 1, 'a new offer of a bookmarked menu notifies the student');
select is((select params ->> 'menu_name' from public.list_notifications(50, null) where type = 'bookmarked_menu_listed'), 'Zzfu Nasi Goreng', 'the notification names the menu');
select is((select listing_price from public.student_canteen_menu('c1200000-0000-4000-8000-00000000000a', null, 30, 0) where id = 'e1200000-0000-4000-8000-000000000001'), 12000, 'Semua menu shows the offer price');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.list_notifications(50, null) where type = 'bookmarked_menu_listed'), 0, 'students without the bookmark are not notified');

-- ---------------------------------------------------------------------------
-- Student reserves on L1; canteen edits and confirms
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(pg_temp.error_of($$select * from public.reserve_listing(current_setting('fu.l1')::uuid, 4)$$), 'LIMIT_REACHED|PORTIONS_PER_ORDER', 'at most 3 portions per order');
select ok(set_config('fu.code1', (select pickup_code from public.reserve_listing(current_setting('fu.l1')::uuid, 2)), true) ~ '^[A-HJ-NP-Z2-9]{8}$', 'the pickup code has 8 unambiguous characters');
select is((select quantity_available from public.listings where id = current_setting('fu.l1')::uuid), 3, 'reserving takes the stock');
select ok(set_config('fu.o2', (select order_id::text from public.reserve_listing('f1200000-0000-4000-8000-0000000000b1', 1)), true) is not null, 'a second order');
select ok((select pickup_code from public.reserve_listing('f1200000-0000-4000-8000-0000000000b2', 1)) is not null, 'a third order');
select is(pg_temp.error_of($$select * from public.reserve_listing('f1200000-0000-4000-8000-0000000000b3', 1)$$), 'LIMIT_REACHED|ACTIVE_ORDERS', 'a fourth open order is refused');
select is(pg_temp.error_of($$select public.cancel_order(current_setting('fu.o2')::uuid)$$), null, 'students cancel their own order');
select is(pg_temp.error_of($$select public.cancel_order(current_setting('fu.o2')::uuid)$$), 'INVALID_STATUS|', 'a cancelled order cannot be cancelled again');
select is((select quantity_available from public.listings where id = 'f1200000-0000-4000-8000-0000000000b1'), 9, 'cancelling returns the stock once');

set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(pg_temp.error_of($$select public.update_listing(current_setting('fu.l1')::uuid, 12000, 1, now() + interval '2 hours', now(), now() + interval '4 hours')$$), 'INVALID_QUANTITY|QUANTITY_BELOW_COMMITTED', 'portions cannot drop below the reserved ones');
select is(pg_temp.error_of($$select public.update_listing(current_setting('fu.l1')::uuid, 25000, 5, now() + interval '2 hours', now(), now() + interval '4 hours')$$), 'INVALID_PRICE|', 'an edit keeps the price under normal');
select is(pg_temp.error_of($$select public.update_listing(current_setting('fu.l1')::uuid, 11000, 6, now() + interval '2 hours', now(), now() + interval '4 hours')$$), null, 'price and portions can be edited');
select is((select quantity_available from public.listings where id = current_setting('fu.l1')::uuid), 4, 'the edit keeps the reserved portions');
select is((select count(*)::int from public.list_notifications(50, null) where type = 'new_reservation'), 1, 'the canteen hears about the open reservation');
select is(pg_temp.error_of($$select * from public.preview_pickup('ZZZZZZZZ')$$), 'INVALID_CODE|', 'an unknown code is rejected');
select is((select total_due from public.preview_pickup(lower(current_setting('fu.code1')) || ' ')), 24000, 'preview accepts lowercase and spaces and shows the total');
reset role;
select is((select status::text from public.orders where pickup_code = current_setting('fu.code1')), 'reserved', 'preview changes nothing');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000004","role":"authenticated"}';
select is(pg_temp.error_of($$select * from public.preview_pickup(current_setting('fu.code1'))$$), 'INVALID_CODE|', 'another canteen cannot preview the code');
select is(pg_temp.error_of($$select * from public.confirm_pickup(current_setting('fu.code1'))$$), 'INVALID_CODE|', 'nor confirm it');

set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select total_due from public.confirm_pickup(current_setting('fu.code1'))), 24000, 'the canteen confirms the pickup');
select is(pg_temp.error_of($$select * from public.confirm_pickup(current_setting('fu.code1'))$$), 'ALREADY_PICKED_UP|', 'a code works once');
select is((select count(*)::int from public.canteen_pickup_history(now() - interval '1 day', 50, null) where status = 'picked_up'), 1, 'Riwayat shows the pickup');

-- ---------------------------------------------------------------------------
-- Student inbox after the edit and pickup
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.list_notifications(50, null) where type = 'listing_changed'), 1, 'a price edit notifies the reserved student');
select is((select count(*)::int from public.list_notifications(50, null) where type = 'bookmarked_menu_listed'), 1, 'an edit never repeats the bookmark notification');
select is((select count(*)::int from public.list_notifications(50, null) where type = 'pickup_confirmed'), 1, 'the student hears about the pickup');
select ok(public.unread_notification_count() > 0, 'there are unread notifications');
select is(public.mark_notifications_read(array(select id from public.list_notifications(1, null))), 1, 'one notification can be marked read');
select ok(public.mark_all_notifications_read() > 0, 'all can be marked read');
select is(public.unread_notification_count(), 0, 'nothing is unread afterwards');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000002","role":"authenticated"}';
reset role;
select set_config('fu.s1_notes', (select array_agg(id)::text from public.notifications where user_id = 'd1200000-0000-4000-8000-000000000001'), true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.mark_notifications_read(current_setting('fu.s1_notes')::uuid[]), 0, 'students cannot mark other students'' notifications');

-- ---------------------------------------------------------------------------
-- Canteen: remove listing
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select ok(set_config('fu.l2', public.create_listing('e1200000-0000-4000-8000-000000000002', 3, 5000, now() + interval '2 hours')::text, true) is not null, 'a second offer');
select is(public.remove_listing(current_setting('fu.l2')::uuid), 'deleted', 'an offer without orders is deleted');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000002","role":"authenticated"}';
select ok(set_config('fu.o3', (select order_id::text from public.reserve_listing(current_setting('fu.l1')::uuid, 1)), true) is not null, 'S2 reserves on L1');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(public.remove_listing(current_setting('fu.l1')::uuid), 'cancelled', 'an offer with orders is cancelled, not deleted');
select is((select display_status from public.canteen_list_listings('history') where id = current_setting('fu.l1')::uuid), 'cancelled', 'it moves to Riwayat');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000002","role":"authenticated"}';
select is((select status::text from public.get_my_orders() where id = current_setting('fu.o3')::uuid), 'cancelled', 'its reserved orders are cancelled');
select is((select count(*)::int from public.list_notifications(50, null) where type = 'order_cancelled_by_canteen'), 1, 'and the student is told');
select is(pg_temp.error_of($$select * from public.reserve_listing(current_setting('fu.l1')::uuid, 1)$$), 'LISTING_CLOSED|', 'a removed offer cannot be reserved');

-- ---------------------------------------------------------------------------
-- Reminders and cleanup (pg_cron jobs, called directly)
-- ---------------------------------------------------------------------------
select ok((select pickup_code from public.reserve_listing('f1200000-0000-4000-8000-0000000000b3', 1)) is not null, 'S2 reserves on LY3');
reset role;
update public.listings set pickup_deadline = now() + interval '10 minutes' where id = 'f1200000-0000-4000-8000-0000000000b3';
select is(private.send_pickup_reminders() >= 1, true, 'orders due within 15 minutes get a reminder');
select is((select count(*)::int from public.notifications where user_id = 'd1200000-0000-4000-8000-000000000002' and type = 'pickup_reminder'), 1, 'the student has one reminder');
select private.send_pickup_reminders();
select is((select count(*)::int from public.notifications where user_id = 'd1200000-0000-4000-8000-000000000002' and type = 'pickup_reminder'), 1, 'a reminder is sent only once');
insert into public.notifications (user_id, type, params, created_at) values
  ('d1200000-0000-4000-8000-000000000002', 'order_expired', '{}', now() - interval '31 days');
select ok(private.cleanup_notifications() >= 1, 'cleanup removes old notifications');
select is((select count(*)::int from public.notifications where user_id = 'd1200000-0000-4000-8000-000000000002' and created_at < now() - interval '30 days'), 0, 'nothing older than 30 days remains');

-- ---------------------------------------------------------------------------
-- Admin sales
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000001","role":"authenticated"}';
select is(pg_temp.error_of($$select public.admin_canteen_sales(null, '7d')$$), 'NOT_ADMIN|', 'students cannot read sales');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(pg_temp.error_of($$select public.admin_canteen_sales(null, '7d')$$), 'NOT_ADMIN|', 'canteen staff cannot read sales');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000005","role":"authenticated"}';
select ok(public.admin_canteen_sales(null, '30d') is not null, 'admins read campus sales');
select ok(public.admin_canteen_sales('c1200000-0000-4000-8000-00000000000a', '7d')::text ~ '24000', 'the canteen''s picked-up revenue is counted');
select is(pg_temp.error_of($$select public.admin_canteen_sales(null, '1y')$$), 'VALIDATION_ERROR|', 'an unknown period is rejected');
select is(pg_temp.error_of($$select public.admin_canteen_sales('c1200000-0000-4000-8000-0000000000ff', '7d')$$), 'CANTEEN_NOT_FOUND|', 'an unknown canteen is rejected');

-- ---------------------------------------------------------------------------
-- Deactivated canteen: hidden from student browse RPCs
-- ---------------------------------------------------------------------------
select ok((select closed_listings from public.admin_deactivate_canteen('c1200000-0000-4000-8000-00000000000b')) >= 1, 'the admin deactivates Y');
set local request.jwt.claims = '{"sub":"d1200000-0000-4000-8000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.search_canteens('zzfu kantin')), 1, 'search hides the inactive canteen');
select is(pg_temp.error_of($$select * from public.student_canteen_menu('c1200000-0000-4000-8000-00000000000b', null, 30, 0)$$), 'CANTEEN_NOT_FOUND|', 'its menu cannot be opened');
reset role;

select * from finish();
rollback;
