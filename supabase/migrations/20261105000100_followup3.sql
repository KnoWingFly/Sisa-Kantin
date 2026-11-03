-- Follow-up 3: canteen and menu search on Beranda, the student "Semua menu" list, menu bookmarks
-- (Favorit) and the bookmarked_menu_listed notification.
--
-- * pg_trgm + GIN trigram indexes for case-insensitive substring search on canteen and menu names.
-- * canteens.is_simulated (simulated demo canteens carry the visible badge).
-- * menu_bookmarks: students read and delete their own rows; inserts only through toggle_bookmark.
-- * RPCs (students only): search_canteens, student_canteen_menu, student_favorite_menus,
--   toggle_bookmark.
-- * Students may read the photo of any menu item they can see (the "Semua menu" rows).
-- * AFTER INSERT trigger on listings: one notification per student who bookmarked the menu.
--
-- "Open" penawaran everywhere below: status active, pickup deadline in the future, portions left.
-- New stable error codes: BOOKMARK_LIMIT. New INVALID_INPUT hint: QUERY_TOO_LONG.

create extension if not exists pg_trgm with schema extensions;

-- ===========================================================================
-- 1. Simulated canteens
-- ===========================================================================
alter table public.canteens add column is_simulated boolean not null default false;
grant select (is_simulated) on public.canteens to authenticated;

-- ===========================================================================
-- 2. Search indexes
-- ===========================================================================
create index canteens_name_trgm_idx on public.canteens
  using gin (lower(name) extensions.gin_trgm_ops);
create index menu_items_name_trgm_idx on public.menu_items
  using gin (lower(name) extensions.gin_trgm_ops) where deleted_at is null;
-- menu_items_canteen_id_idx (canteen_id) already exists; this one serves the "open penawaran of
-- this menu" lookups.
create index listings_menu_item_status_idx on public.listings (menu_item_id, status);

-- ===========================================================================
-- 3. Bookmarks
-- ===========================================================================
create table public.menu_bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, menu_item_id)
);
create index menu_bookmarks_menu_item_id_idx on public.menu_bookmarks (menu_item_id);

alter table public.menu_bookmarks enable row level security;
revoke all on public.menu_bookmarks from anon, authenticated;
grant select, delete on public.menu_bookmarks to authenticated;

-- No insert or update policy: rows are added only by toggle_bookmark (definer).
create policy menu_bookmarks_select_own on public.menu_bookmarks
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.current_user_role()) = 'student');

create policy menu_bookmarks_delete_own on public.menu_bookmarks
  for delete to authenticated
  using (user_id = (select auth.uid()) and (select private.current_user_role()) = 'student');

-- ===========================================================================
-- 4. Menu photos are readable wherever the menu item itself is readable
--    (menu_items RLS applies inside the subquery: active, not deleted, active canteen).
-- ===========================================================================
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
    )
  );

-- ===========================================================================
-- 5. Helpers
-- ===========================================================================
create function private.require_student()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if (select private.current_user_role()) is distinct from 'student' then
    raise exception 'NOT_ALLOWED';
  end if;
end;
$$;
revoke all on function private.require_student() from public;
grant execute on function private.require_student() to authenticated;

-- LIKE pattern for a substring match: lower-cased, with \, % and _ escaped (ESCAPE '\').
create function private.like_contains(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select '%' || replace(replace(replace(lower(p_text), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;
revoke all on function private.like_contains(text) from public;
grant execute on function private.like_contains(text) to authenticated;

-- ===========================================================================
-- 6. search_canteens: Beranda search (canteen name OR any menu name), category and Favorit
--    filters (AND). Security invoker: RLS already limits students to active canteens and their
--    visible menus and open listings, and to their own bookmarks.
-- ===========================================================================
create function public.search_canteens(
  p_q text default null,
  p_category_id uuid default null,
  p_favorites_only boolean default false,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  name text,
  location text,
  is_simulated boolean,
  has_active_listing boolean,
  open_listing_count integer,
  matched_menus text[]
)
language plpgsql
stable
set search_path = ''
as $$
declare
  c_max_query constant integer := 60;
  v_q text := nullif(btrim(coalesce(p_q, '')), '');
  v_pattern text;
  v_slug text;
  v_category uuid;
begin
  perform private.require_student();
  if v_q is not null and char_length(v_q) > c_max_query then
    raise exception 'INVALID_INPUT' using hint = 'QUERY_TOO_LONG';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 or p_offset is null or p_offset < 0
     or p_offset > 10000 then
    raise exception 'INVALID_INPUT';
  end if;
  v_pattern := case when v_q is null then null else private.like_contains(v_q) end;

  -- A default category matches the same default (slug) in every canteen.
  if p_category_id is not null then
    select mc.id, mc.slug into v_category, v_slug
    from public.menu_categories mc where mc.id = p_category_id;
    if v_category is null then
      raise exception 'CATEGORY_NOT_FOUND';
    end if;
  end if;

  return query
  select c.id, c.name, c.location, c.is_simulated,
         coalesce(ol.n, 0) > 0,
         coalesce(ol.n, 0)::integer,
         case
           when v_pattern is null or lower(c.name) like v_pattern escape '\' then '{}'::text[]
           else coalesce(mm.names, '{}'::text[])
         end
  from public.canteens c
  left join lateral (
    select count(*) as n
    from public.listings l
    where l.canteen_id = c.id and l.status = 'active' and l.pickup_deadline > now()
      and l.quantity_available > 0
  ) ol on true
  left join lateral (
    select array_agg(x.name order by x.name) as names
    from (
      select m.name
      from public.menu_items m
      where v_pattern is not null and m.canteen_id = c.id and m.deleted_at is null
        and lower(m.name) like v_pattern escape '\'
      order by m.name
      limit 3
    ) x
  ) mm on true
  where c.is_active
    and (
      v_pattern is null
      or lower(c.name) like v_pattern escape '\'
      or exists (
        select 1 from public.menu_items m
        where m.canteen_id = c.id and m.deleted_at is null
          and lower(m.name) like v_pattern escape '\'
      )
    )
    and (
      v_category is null
      or exists (
        select 1
        from public.menu_items m
        join public.menu_categories mc on mc.id = m.category_id
        where m.canteen_id = c.id and m.deleted_at is null
          and (mc.id = v_category or (v_slug is not null and mc.slug = v_slug))
      )
    )
    and (
      not coalesce(p_favorites_only, false)
      or exists (
        select 1
        from public.menu_bookmarks b
        join public.menu_items m on m.id = b.menu_item_id
        where b.user_id = (select auth.uid()) and m.canteen_id = c.id and m.deleted_at is null
      )
    )
  order by (coalesce(ol.n, 0) > 0) desc, lower(c.name), c.id
  limit p_limit offset p_offset;
end;
$$;

-- ===========================================================================
-- 7. student_canteen_menu: "Semua menu" of one active canteen, with the caller's bookmark and
--    the open penawaran (soonest deadline) when there is one. Safe columns only.
-- ===========================================================================
create function public.student_canteen_menu(
  p_canteen_id uuid,
  p_category_id uuid default null,
  p_limit integer default 30,
  p_offset integer default 0
)
returns table (
  id uuid,
  name text,
  category text,
  category_id uuid,
  photo_path text,
  is_bookmarked boolean,
  listing_id uuid,
  listing_price integer,
  listing_remaining integer,
  listing_deadline timestamptz
)
language plpgsql
stable
set search_path = ''
as $$
begin
  perform private.require_student();
  if p_limit is null or p_limit < 1 or p_limit > 50 or p_offset is null or p_offset < 0
     or p_offset > 10000 then
    raise exception 'INVALID_INPUT';
  end if;
  if not exists (select 1 from public.canteens c where c.id = p_canteen_id and c.is_active) then
    raise exception 'CANTEEN_NOT_FOUND';
  end if;

  return query
  select m.id, m.name, m.category, m.category_id, m.photo_path,
         exists (
           select 1 from public.menu_bookmarks b
           where b.user_id = (select auth.uid()) and b.menu_item_id = m.id
         ),
         ol.id, ol.discount_price, ol.quantity_available, ol.pickup_deadline
  from public.menu_items m
  left join lateral (
    select l.id, l.discount_price, l.quantity_available, l.pickup_deadline
    from public.listings l
    where l.menu_item_id = m.id and l.status = 'active' and l.pickup_deadline > now()
      and l.quantity_available > 0
    order by l.pickup_deadline, l.id
    limit 1
  ) ol on true
  where m.canteen_id = p_canteen_id and m.deleted_at is null
    and (p_category_id is null or m.category_id = p_category_id)
  order by (ol.id is not null) desc, lower(m.name), m.id
  limit p_limit offset p_offset;
end;
$$;

-- ===========================================================================
-- 8. student_favorite_menus: the caller's bookmarks on visible menus (at most 50 by design).
-- ===========================================================================
create function public.student_favorite_menus()
returns table (
  id uuid,
  name text,
  category text,
  photo_path text,
  canteen_id uuid,
  canteen_name text,
  listing_id uuid,
  listing_price integer,
  listing_remaining integer,
  listing_deadline timestamptz
)
language plpgsql
stable
set search_path = ''
as $$
begin
  perform private.require_student();
  return query
  select m.id, m.name, m.category, m.photo_path, c.id, c.name,
         ol.id, ol.discount_price, ol.quantity_available, ol.pickup_deadline
  from public.menu_bookmarks b
  join public.menu_items m on m.id = b.menu_item_id and m.deleted_at is null
  join public.canteens c on c.id = m.canteen_id and c.is_active
  left join lateral (
    select l.id, l.discount_price, l.quantity_available, l.pickup_deadline
    from public.listings l
    where l.menu_item_id = m.id and l.status = 'active' and l.pickup_deadline > now()
      and l.quantity_available > 0
    order by l.pickup_deadline, l.id
    limit 1
  ) ol on true
  where b.user_id = (select auth.uid())
  order by (ol.id is not null) desc, b.created_at desc, m.id
  limit 100;
end;
$$;

-- ===========================================================================
-- 9. toggle_bookmark: definer because students have no insert privilege on menu_bookmarks.
--    Removing always works; adding needs a visible menu of an active canteen and stays within
--    50 bookmarks on visible menus.
-- ===========================================================================
create function public.toggle_bookmark(p_menu_item_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_bookmarks constant integer := 50;
  v_user uuid := (select auth.uid());
begin
  perform private.require_student();

  -- Serialises concurrent toggles of one student so the limit holds.
  perform 1 from public.profiles p where p.id = v_user for update;

  delete from public.menu_bookmarks b
  where b.user_id = v_user and b.menu_item_id = p_menu_item_id;
  if found then
    return false;
  end if;

  if not exists (
    select 1
    from public.menu_items m
    join public.canteens c on c.id = m.canteen_id
    where m.id = p_menu_item_id and m.deleted_at is null and m.is_active and c.is_active
  ) then
    raise exception 'NOT_FOUND';
  end if;

  if (select count(*)
      from public.menu_bookmarks b
      join public.menu_items m on m.id = b.menu_item_id and m.deleted_at is null
      join public.canteens c on c.id = m.canteen_id and c.is_active
      where b.user_id = v_user) >= c_max_bookmarks then
    raise exception 'BOOKMARK_LIMIT';
  end if;

  insert into public.menu_bookmarks (user_id, menu_item_id)
  values (v_user, p_menu_item_id)
  on conflict do nothing;
  return true;
end;
$$;

-- ===========================================================================
-- 10. Notification: a new open penawaran for a bookmarked menu
-- ===========================================================================
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'order_cancelled_by_canteen', 'listing_changed', 'canteen_deactivated', 'order_expired',
  'pickup_confirmed', 'pickup_reminder', 'new_reservation', 'order_cancelled_by_student',
  'bookmarked_menu_listed'
));

-- One notification per student and listing, however the listing row got there.
create unique index notifications_bookmark_listing_key
  on public.notifications (user_id, (params ->> 'listing_id'))
  where type = 'bookmarked_menu_listed';

create function private.notify_bookmarked_menu_listed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, params)
  select b.user_id, 'bookmarked_menu_listed', jsonb_build_object(
    'listing_id', new.id,
    'menu_item_id', new.menu_item_id,
    'menu_name', left(m.name, 120),
    'canteen_id', new.canteen_id,
    'canteen_name', left(c.name, 120),
    'price', new.discount_price
  )
  from public.menu_bookmarks b
  join public.menu_items m on m.id = b.menu_item_id and m.deleted_at is null
  join public.canteens c on c.id = new.canteen_id and c.is_active
  join public.profiles p on p.id = b.user_id and p.role = 'student'
  where b.menu_item_id = new.menu_item_id
  on conflict do nothing;
  return null;
end;
$$;
revoke all on function private.notify_bookmarked_menu_listed() from public;

-- Inserts only: edits, price drops and cancellations never notify.
create trigger listings_notify_bookmarks
  after insert on public.listings
  for each row
  when (new.status = 'active' and new.quantity_available > 0)
  execute function private.notify_bookmarked_menu_listed();

-- ===========================================================================
-- 11. Grants
-- ===========================================================================
revoke all on function public.search_canteens(text, uuid, boolean, integer, integer) from public, anon;
revoke all on function public.student_canteen_menu(uuid, uuid, integer, integer) from public, anon;
revoke all on function public.student_favorite_menus() from public, anon;
revoke all on function public.toggle_bookmark(uuid) from public, anon;

grant execute on function public.search_canteens(text, uuid, boolean, integer, integer) to authenticated;
grant execute on function public.student_canteen_menu(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.student_favorite_menus() to authenticated;
grant execute on function public.toggle_bookmark(uuid) to authenticated;
