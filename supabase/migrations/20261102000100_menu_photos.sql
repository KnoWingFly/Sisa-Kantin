-- Redesign D3: menu items own the photo and a short description.
-- * menu_items.photo_path / description (nullable; description max 200).
-- * Photos of menu items live at "<canteen_id>/menu/<file>"; older listing photos stay at
--   "<canteen_id>/<file>". Both forms are pinned to the row's own canteen.
-- * create_listing no longer takes a photo: it snapshots the menu item's photo_path into the
--   listing and uses the menu description as the default description.
-- * Storage: the menu/ sub-folder is allowed for uploads; an object that a listing or menu item
--   references can no longer be deleted, renamed or overwritten. Read access is unchanged: students still see only
--   photos of listings they can see.

-- ---------------------------------------------------------------------------
-- menu_items: new columns, checks, column grants
-- ---------------------------------------------------------------------------
alter table public.menu_items
  add column photo_path text,
  add column description text;

alter table public.menu_items add constraint menu_items_photo_path_owner check (
  photo_path is null or (
    char_length(photo_path) <= 300
    and photo_path ~ '^[0-9a-f-]{36}/(menu/)?[A-Za-z0-9_-][A-Za-z0-9_-]{0,179}\.(jpg|jpeg|png|webp)$'
    and split_part(photo_path, '/', 1) = canteen_id::text
  )
);

-- Same cleanliness rule as listing descriptions (no control/bidi/zero-width characters, no runs
-- of blank lines), plus the 200-character cap.
alter table public.menu_items add constraint menu_items_description_clean check (
  description is null or (
    char_length(description) <= 200
    and description = btrim(description, E' \n')
    and description !~ E'[\u0001-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩﻿]'
    and description !~ E'\n{3,}'
  )
);

grant insert (photo_path, description) on public.menu_items to authenticated;
grant update (photo_path, description) on public.menu_items to authenticated;

-- ---------------------------------------------------------------------------
-- listings: the snapshot may come from the menu/ sub-folder
-- ---------------------------------------------------------------------------
alter table public.listings drop constraint listings_photo_path_owner;
alter table public.listings add constraint listings_photo_path_owner check (
  photo_path is null or (
    photo_path ~ '^[0-9a-f-]{36}/(menu/)?[A-Za-z0-9_-][A-Za-z0-9_-]{0,179}\.(jpg|jpeg|png|webp)$'
    and split_part(photo_path, '/', 1) = canteen_id::text
  )
);

-- ---------------------------------------------------------------------------
-- Backfill: each menu item without a photo takes the photo of its most recent listing that
-- has one. A function so the rule is testable; safe to run again.
-- ---------------------------------------------------------------------------
create function private.backfill_menu_photos()
returns integer
language sql
set search_path = ''
as $$
  with latest as (
    select distinct on (l.menu_item_id) l.menu_item_id, l.photo_path
    from public.listings l
    where l.photo_path is not null
    order by l.menu_item_id, l.created_at desc
  ), updated as (
    update public.menu_items m
    set photo_path = latest.photo_path
    from latest
    where latest.menu_item_id = m.id and m.photo_path is null
    returning 1
  )
  select count(*)::integer from updated;
$$;
revoke all on function private.backfill_menu_photos() from public;

select private.backfill_menu_photos();

-- ---------------------------------------------------------------------------
-- create_listing: no photo parameter; photo and default description come from the menu item.
-- Validation, ownership checks, error codes and grants are unchanged.
-- ---------------------------------------------------------------------------
drop function public.create_listing(uuid, integer, integer, timestamptz, text, text, text);

create function public.create_listing(
  p_menu_item_id uuid,
  p_quantity integer,
  p_discount_price integer,
  p_pickup_deadline timestamptz,
  p_title text default null,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_min_deadline constant interval := interval '10 minutes';
  c_max_deadline constant interval := interval '24 hours';
  c_max_active_listings constant integer := 50;
  v_canteen uuid := private.current_canteen_id();
  v_item record;
  v_title text;
  v_description text;
  v_photo text;
  v_id uuid;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;

  select m.id, m.canteen_id, m.name, m.normal_price, m.is_active, m.photo_path, m.description
  into v_item
  from public.menu_items m where m.id = p_menu_item_id;
  if not found or v_item.canteen_id <> v_canteen then
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_item.is_active then
    raise exception 'INVALID_INPUT' using hint = 'MENU_ITEM_INACTIVE';
  end if;

  if p_quantity is null or p_quantity <= 0 or p_quantity > 10000 then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_discount_price is null or p_discount_price < 0 or p_discount_price >= v_item.normal_price then
    raise exception 'INVALID_PRICE';
  end if;
  if p_pickup_deadline is null or p_pickup_deadline <= now() then
    raise exception 'DEADLINE_PASSED';
  end if;
  if p_pickup_deadline < now() + c_min_deadline then
    raise exception 'INVALID_INPUT' using hint = 'DEADLINE_TOO_SOON';
  end if;
  if p_pickup_deadline > now() + c_max_deadline then
    raise exception 'INVALID_INPUT' using hint = 'DEADLINE_TOO_FAR';
  end if;

  v_title := private.clean_listing_text(coalesce(nullif(btrim(p_title), ''), v_item.name), false);
  if v_title = '' then
    v_title := v_item.name;
  end if;
  -- NULL means "use the menu item's description"; an explicit '' keeps the listing empty.
  v_description := private.clean_listing_text(coalesce(p_description, v_item.description), true);
  if char_length(v_title) > 120 or char_length(v_description) > 1000 then
    raise exception 'INVALID_INPUT' using hint = 'TEXT_TOO_LONG';
  end if;

  -- Snapshot the menu photo; it must still exist in this canteen's folder.
  v_photo := v_item.photo_path;
  if v_photo is not null and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'listing-photos' and o.name = v_photo
      and (storage.foldername(o.name))[1] = v_canteen::text
  ) then
    raise exception 'INVALID_INPUT' using hint = 'PHOTO_MISSING';
  end if;

  -- Serialise listing creation per canteen so the cap cannot be raced.
  perform 1 from public.canteens c where c.id = v_canteen for update;
  if (select count(*) from public.listings l
      where l.canteen_id = v_canteen and l.status = 'active' and l.pickup_deadline > now())
     >= c_max_active_listings then
    raise exception 'LIMIT_REACHED' using hint = 'ACTIVE_LISTINGS';
  end if;

  insert into public.listings (
    menu_item_id, canteen_id, title, description, photo_path,
    quantity_total, quantity_available, discount_price, pickup_deadline, status
  ) values (
    v_item.id, v_canteen, v_title, v_description, v_photo,
    p_quantity, p_quantity, p_discount_price, p_pickup_deadline, 'active'
  )
  returning id into v_id;
  return v_id;
exception
  when check_violation then
    raise exception 'INVALID_INPUT';
end;
$$;

revoke all on function public.create_listing(uuid, integer, integer, timestamptz, text, text) from public, anon;
grant execute on function public.create_listing(uuid, integer, integer, timestamptz, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: allow "<canteen>/menu/<file>" uploads; never delete a referenced object.
-- ---------------------------------------------------------------------------
drop policy listing_photos_insert on storage.objects;
create policy listing_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
    and name ~ '^[0-9a-f-]{36}/(menu/)?[A-Za-z0-9_-]{1,180}\.(jpg|jpeg|png|webp)$'
  );

drop policy listing_photos_update on storage.objects;
-- Renaming (move) or overwriting a referenced object would break listings just like deleting
-- it, so updates need the same "not referenced" condition as deletes.
create policy listing_photos_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
    and not exists (select 1 from public.listings l where l.photo_path = storage.objects.name)
    and not exists (select 1 from public.menu_items m where m.photo_path = storage.objects.name)
  )
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
    and name ~ '^[0-9a-f-]{36}/(menu/)?[A-Za-z0-9_-]{1,180}\.(jpg|jpeg|png|webp)$'
  );

-- A canteen may delete only its own objects that no listing and no menu item points at.
-- (Both tables are read under the caller's RLS; a canteen sees all of its own rows.)
drop policy listing_photos_delete on storage.objects;
create policy listing_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
    and not exists (select 1 from public.listings l where l.photo_path = storage.objects.name)
    and not exists (select 1 from public.menu_items m where m.photo_path = storage.objects.name)
  );
