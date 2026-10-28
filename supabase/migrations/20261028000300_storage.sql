-- Phase 1: private bucket for listing photos.
-- Object paths are "<canteen_id>/<file>". Photos are re-encoded to JPEG client-side.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Read: the owning canteen, admins, and anyone signed in when the photo belongs
-- to a listing they can see (listings RLS applies inside the subquery).
create policy listing_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'listing-photos'
    and (
      (storage.foldername(name))[1] = (select private.current_canteen_id())::text
      or (select private.is_admin())
      or exists (select 1 from public.listings l where l.photo_path = storage.objects.name)
    )
  );

create policy listing_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
  );

create policy listing_photos_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
  )
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
  );

create policy listing_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
  );
