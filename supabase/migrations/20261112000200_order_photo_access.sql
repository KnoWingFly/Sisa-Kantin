-- Students can read the photo of a listing they ordered, even after it closes.
--
-- `get_my_orders` now returns `photo_path` for history rows, but a signed URL still needs SELECT on
-- the storage object. `listing_photos_select` only exposes photos of listings the student can see
-- today (active listings), so a finished order fell back to the category placeholder.
--
-- The check must be SECURITY DEFINER: inside a storage policy the caller is `authenticated`, so a
-- plain join to `public.listings` would be filtered by `listings_select` (closed listings are
-- invisible to students) and never match. The helper is scoped to `auth.uid()` and only answers for
-- photos of the caller's own orders.
create or replace function private.can_read_order_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    join public.listings l on l.id = o.listing_id
    where o.student_id = (select auth.uid())
      and l.photo_path = object_name
  );
$$;

revoke all on function private.can_read_order_photo(text) from public, anon;
grant execute on function private.can_read_order_photo(text) to authenticated;

drop policy listing_photos_select on storage.objects;
create policy listing_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'listing-photos'
    and (
      (storage.foldername(name))[1] = (select private.current_canteen_id())::text
      or (select private.is_admin())
      or exists (select 1 from public.listings l where l.photo_path = storage.objects.name)
      or exists (select 1 from public.menu_items m where m.photo_path = storage.objects.name)
      or (select private.can_read_order_photo(name))
    )
  );
