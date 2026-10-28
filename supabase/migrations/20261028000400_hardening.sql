-- Phase 1 hardening (from the Phase 1 security review).

-- ---------------------------------------------------------------------------
-- 1. Default privileges. Supabase grants new public functions/tables/sequences to
--    anon and authenticated by name, which REVOKE ... FROM PUBLIC does not undo.
--    From now on every function needs an explicit GRANT EXECUTE.
-- ---------------------------------------------------------------------------
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- Existing objects: TRUNCATE ignores RLS and MAINTAIN allows LOCK TABLE; API roles need neither.
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Pickup codes are secret to the student. Canteen staff and admins can read
--    every other order column; the code is only returned to its owner through a
--    student-scoped RPC (Phase 2) and compared inside confirm_pickup (Phase 3).
-- ---------------------------------------------------------------------------
revoke select on public.orders from authenticated;
grant select (id, listing_id, student_id, quantity, unit_normal_price, unit_discount_price,
  status, created_at, picked_up_at) on public.orders to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Simulated-data flag can only be set by seed/service code, not by staff.
-- ---------------------------------------------------------------------------
revoke insert, update on public.daily_logs from authenticated;
grant insert (menu_item_id, log_date, produced, sold) on public.daily_logs to authenticated;
grant update (produced, sold) on public.daily_logs to authenticated;

-- ---------------------------------------------------------------------------
-- 4. A listing photo must live in the listing's own canteen folder, and the
--    storage read rule checks that too (no cross-canteen reads via photo_path).
-- ---------------------------------------------------------------------------
alter table public.listings add constraint listings_photo_path_owner check (
  photo_path is null
  or (
    photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,200}$'
    and split_part(photo_path, '/', 1) = canteen_id::text
  )
);

drop policy listing_photos_select on storage.objects;
create policy listing_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'listing-photos'
    and (
      (storage.foldername(name))[1] = (select private.current_canteen_id())::text
      or (select private.is_admin())
      or exists (
        select 1 from public.listings l
        where l.photo_path = storage.objects.name
          and (storage.foldername(storage.objects.name))[1] = l.canteen_id::text
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Price invariant also holds when a menu item's normal price changes.
--    check_listing_price does not need definer rights (the owning canteen can read its items).
-- ---------------------------------------------------------------------------
alter function private.check_listing_price() security invoker;

create function private.check_menu_item_price()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.listings l
    where l.menu_item_id = new.id
      and l.status in ('draft', 'active')
      and l.discount_price >= new.normal_price
  ) then
    raise exception 'INVALID_PRICE' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.check_menu_item_price() from public;

create trigger menu_items_check_price
  after update of normal_price on public.menu_items
  for each row execute function private.check_menu_item_price();

-- ---------------------------------------------------------------------------
-- 6. Display names: no control or bidi/zero-width characters, not whitespace-only.
-- ---------------------------------------------------------------------------
create function private.clean_display_name(raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    btrim(regexp_replace(coalesce(raw, ''),
      E'[[:cntrl:]​-‏‪-‮⁦-⁩﻿]', '', 'g')),
    80
  );
$$;
revoke all on function private.clean_display_name(text) from public;

alter table public.profiles drop constraint profiles_display_name_check;
alter table public.profiles add constraint profiles_display_name_check check (
  char_length(btrim(display_name)) between 1 and 80
  and display_name = btrim(display_name)
  and display_name !~ E'[[:cntrl:]​-‏‪-‮⁦-⁩﻿]'
);

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := private.clean_display_name(new.raw_user_meta_data ->> 'display_name');
  v_lang public.app_language := case
    when new.raw_user_meta_data ->> 'preferred_language' = 'en' then 'en'::public.app_language
    else 'id'::public.app_language
  end;
begin
  if v_name = '' then
    v_name := 'Pengguna';
  end if;
  insert into public.profiles (id, display_name, role, canteen_id, preferred_language)
  values (new.id, v_name, 'student', null, v_lang);
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

-- ---------------------------------------------------------------------------
-- 7. Safer defaults: nothing is published unless a caller sets status explicitly
--    (AI drafts are never auto-published). leftover is never null.
-- ---------------------------------------------------------------------------
alter table public.listings alter column status set default 'draft';
alter table public.daily_logs alter column leftover set not null;
