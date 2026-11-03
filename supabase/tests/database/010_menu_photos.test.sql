-- Redesign D3: menu-owned photos and descriptions, create_listing snapshotting them, the
-- backfill rule, and the storage invariants (own-folder writes, unchanged student reads,
-- referenced objects not deletable).
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

-- Fixtures
insert into public.canteens (id, name) values
  ('ca000000-0000-4000-8000-0000000000a1', 'Photo Canteen A'),
  ('ca000000-0000-4000-8000-0000000000b1', 'Photo Canteen B');
insert into auth.users (id, email, raw_user_meta_data) values
  ('da000000-0000-4000-8000-000000000001', 'stu@photo.test', '{"display_name":"Stu"}'),
  ('da000000-0000-4000-8000-000000000003', 'staff.a@photo.test', '{"display_name":"Staff A"}'),
  ('da000000-0000-4000-8000-000000000004', 'staff.b@photo.test', '{"display_name":"Staff B"}');
update public.profiles set role = 'canteen', canteen_id = 'ca000000-0000-4000-8000-0000000000a1'
  where id = 'da000000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'ca000000-0000-4000-8000-0000000000b1'
  where id = 'da000000-0000-4000-8000-000000000004';

insert into public.menu_items (id, canteen_id, name, normal_price, category) values
  ('ea000000-0000-4000-8000-0000000000a1', 'ca000000-0000-4000-8000-0000000000a1', 'Nasi Goreng', 16000, 'Nasi'),
  ('ea000000-0000-4000-8000-0000000000a2', 'ca000000-0000-4000-8000-0000000000a1', 'Mie Ayam', 15000, 'Mie'),
  ('ea000000-0000-4000-8000-0000000000a3', 'ca000000-0000-4000-8000-0000000000a1', 'Soto', 15000, 'Kuah'),
  ('ea000000-0000-4000-8000-0000000000b1', 'ca000000-0000-4000-8000-0000000000b1', 'Bakso', 16000, 'Kuah');

insert into storage.objects (bucket_id, name) values
  ('listing-photos', 'ca000000-0000-4000-8000-0000000000a1/menu/nasi.jpg'),
  ('listing-photos', 'ca000000-0000-4000-8000-0000000000a1/menu/unlisted.jpg'),
  ('listing-photos', 'ca000000-0000-4000-8000-0000000000a1/old.jpg'),
  ('listing-photos', 'ca000000-0000-4000-8000-0000000000a1/newer.jpg');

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

-- ---------------------------------------------------------------------------
-- Columns, checks and privileges
-- ---------------------------------------------------------------------------
select has_column('public', 'menu_items', 'photo_path', 'menu_items has photo_path');
select has_column('public', 'menu_items', 'description', 'menu_items has description');
select ok(has_column_privilege('authenticated', 'public.menu_items', 'photo_path', 'UPDATE'), 'staff may update photo_path (RLS limits rows)');
select ok(has_column_privilege('authenticated', 'public.menu_items', 'description', 'INSERT'), 'staff may insert a description');
select ok(not has_column_privilege('authenticated', 'public.menu_items', 'canteen_id', 'UPDATE'), 'canteen_id is still not updatable');
select throws_ok(
  $$update public.menu_items set description = repeat('x', 201) where id = 'ea000000-0000-4000-8000-0000000000a1'$$,
  '23514', null, 'descriptions are capped at 200 characters'
);
select throws_ok(
  E'update public.menu_items set description = E''bad\\u202Etext'' where id = ''ea000000-0000-4000-8000-0000000000a1''',
  '23514', null, 'descriptions reject bidi characters'
);
select throws_ok(
  $$update public.menu_items set photo_path = 'ca000000-0000-4000-8000-0000000000a1/menu/x.html' where id = 'ea000000-0000-4000-8000-0000000000a1'$$,
  '23514', null, 'menu photos need an image extension'
);
select throws_ok(
  $$update public.menu_items set photo_path = 'ca000000-0000-4000-8000-0000000000a1/menu/sub/x.jpg' where id = 'ea000000-0000-4000-8000-0000000000a1'$$,
  '23514', null, 'menu photos allow no deeper folders'
);

-- Staff of canteen A, through the API role.
set local role authenticated;
set local request.jwt.claims = '{"sub":"da000000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok(
  $$update public.menu_items
      set photo_path = 'ca000000-0000-4000-8000-0000000000a1/menu/nasi.jpg', description = 'Nasi goreng pedas manis.'
    where id = 'ea000000-0000-4000-8000-0000000000a1'$$,
  'staff set the photo and description of their own item'
);
select throws_ok(
  $$update public.menu_items set photo_path = 'ca000000-0000-4000-8000-0000000000b1/menu/x.jpg' where id = 'ea000000-0000-4000-8000-0000000000a2'$$,
  '23514', null, 'a canteen cannot set a photo_path outside its own folder'
);
update public.menu_items set description = 'hijacked' where id = 'ea000000-0000-4000-8000-0000000000b1';
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'ca000000-0000-4000-8000-0000000000a1/menu/fresh.jpg')$$,
  'staff upload into their own menu folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'ca000000-0000-4000-8000-0000000000b1/menu/evil.jpg')$$,
  '42501', null, 'staff cannot upload into another canteen''s menu folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'ca000000-0000-4000-8000-0000000000a1/menu/deep/x.jpg')$$,
  '42501', null, 'uploads allow only the menu/ sub-folder'
);
reset role;
select is(
  (select description from public.menu_items where id = 'ea000000-0000-4000-8000-0000000000b1'),
  null, 'canteen A cannot change canteen B''s menu item'
);

-- ---------------------------------------------------------------------------
-- create_listing snapshots the menu photo and description
-- ---------------------------------------------------------------------------
select ok(
  not exists (select 1 from pg_proc where proname = 'create_listing' and pronargs = 7),
  'the old create_listing signature with a photo parameter is gone'
);
select ok(not has_function_privilege('anon', 'public.create_listing(uuid, integer, integer, timestamptz, text, text, timestamptz, timestamptz)', 'EXECUTE'), 'anon cannot call create_listing');

set local role authenticated;
set local request.jwt.claims = '{"sub":"da000000-0000-4000-8000-000000000003","role":"authenticated"}';
select lives_ok(
  $$select public.create_listing('ea000000-0000-4000-8000-0000000000a1', 4, 9000, now() + interval '1 hour', 'Default desc')$$,
  'create a listing without a description'
);
select lives_ok(
  $$select public.create_listing('ea000000-0000-4000-8000-0000000000a1', 2, 9000, now() + interval '1 hour', 'Edited desc', 'Porsi besar, edisi sore.')$$,
  'create a listing with an edited description'
);
select lives_ok(
  $$select public.create_listing('ea000000-0000-4000-8000-0000000000a1', 1, 9000, now() + interval '1 hour', 'Empty desc', '')$$,
  'create a listing with the description cleared'
);
select lives_ok(
  $$select public.create_listing('ea000000-0000-4000-8000-0000000000a2', 3, 9000, now() + interval '1 hour', 'No photo')$$,
  'an item without a photo still makes a listing'
);
reset role;
select is(
  (select photo_path || ' | ' || description from public.listings where title = 'Default desc'),
  'ca000000-0000-4000-8000-0000000000a1/menu/nasi.jpg | Nasi goreng pedas manis.',
  'the listing copies the menu photo and uses the menu description by default'
);
select is(
  (select description from public.listings where title = 'Edited desc'),
  'Porsi besar, edisi sore.', 'an edited description wins over the menu default'
);
select is(
  (select description from public.listings where title = 'Empty desc'),
  '', 'an explicit empty description stays empty'
);
select is(
  (select photo_path from public.listings where title = 'No photo'),
  null, 'no menu photo means no listing photo (students see the placeholder)'
);

-- ---------------------------------------------------------------------------
-- Storage reads are unchanged for students
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"da000000-0000-4000-8000-000000000001","role":"authenticated"}';
select ok(
  (select count(*) from storage.objects where name = 'ca000000-0000-4000-8000-0000000000a1/menu/nasi.jpg') = 1,
  'a student can read a menu photo once an active listing uses it'
);
select is_empty(
  $$select 1 from storage.objects where name = 'ca000000-0000-4000-8000-0000000000a1/menu/unlisted.jpg'$$,
  'a student cannot read an unlisted menu photo'
);
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"da000000-0000-4000-8000-000000000004","role":"authenticated"}';
select is_empty(
  $$select 1 from storage.objects where name = 'ca000000-0000-4000-8000-0000000000a1/menu/unlisted.jpg'$$,
  'another canteen cannot read an unlisted menu photo'
);
reset role;

-- Deletes go through the Storage API (direct SQL deletes are blocked by Supabase's trigger), so
-- check the policies here and the real Storage API behaviour in the integration tests.
select ok(
  (select qual like '%listings%' and qual like '%menu_items%' and qual like '%current_canteen_id%'
   from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'listing_photos_delete'),
  'the delete policy blocks objects referenced by a listing or a menu item'
);
select ok(
  (select qual like '%listings%' and qual like '%menu_items%'
   from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'listing_photos_update'),
  'the update policy (rename, overwrite) blocks referenced objects too'
);
-- Renaming a referenced object through SQL updates nothing (the row is invisible to UPDATE).
set local role authenticated;
set local request.jwt.claims = '{"sub":"da000000-0000-4000-8000-000000000003","role":"authenticated"}';
update storage.objects set name = 'ca000000-0000-4000-8000-0000000000a1/menu/moved.jpg'
  where name = 'ca000000-0000-4000-8000-0000000000a1/menu/nasi.jpg';
reset role;

-- ---------------------------------------------------------------------------
-- Backfill: the most recent listing photo becomes the menu photo
-- ---------------------------------------------------------------------------
insert into public.listings (menu_item_id, canteen_id, title, quantity_total, quantity_available, discount_price, pickup_deadline, photo_path, created_at) values
  ('ea000000-0000-4000-8000-0000000000a3', 'ca000000-0000-4000-8000-0000000000a1', 'Old', 1, 1, 1000, now() + interval '1 hour', 'ca000000-0000-4000-8000-0000000000a1/old.jpg', now() - interval '2 days'),
  ('ea000000-0000-4000-8000-0000000000a3', 'ca000000-0000-4000-8000-0000000000a1', 'Newer', 1, 1, 1000, now() + interval '1 hour', 'ca000000-0000-4000-8000-0000000000a1/newer.jpg', now() - interval '1 day'),
  ('ea000000-0000-4000-8000-0000000000a3', 'ca000000-0000-4000-8000-0000000000a1', 'Newest no photo', 1, 1, 1000, now() + interval '1 hour', null, now());
select ok(
  (select count(*) from storage.objects where name = 'ca000000-0000-4000-8000-0000000000a1/menu/nasi.jpg') = 1,
  'a referenced object cannot be renamed by its canteen'
);
select ok(
  not has_function_privilege('authenticated', 'private.backfill_menu_photos()', 'EXECUTE'),
  'API users cannot run the backfill'
);
select ok(private.backfill_menu_photos() >= 1, 'the backfill updates items that had no photo');
select is(
  (select photo_path from public.menu_items where id = 'ea000000-0000-4000-8000-0000000000a3'),
  'ca000000-0000-4000-8000-0000000000a1/newer.jpg',
  'the backfill takes the most recent listing that has a photo'
);
select is(
  (select photo_path from public.menu_items where id = 'ea000000-0000-4000-8000-0000000000a1'),
  'ca000000-0000-4000-8000-0000000000a1/menu/nasi.jpg',
  'the backfill never overwrites an existing menu photo'
);

select * from finish();
rollback;
