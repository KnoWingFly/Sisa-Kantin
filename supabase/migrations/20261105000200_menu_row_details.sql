-- Follow-up 3b: the student menu rows show the normal price and the menu description, so
-- student_canteen_menu and student_favorite_menus return them too. Both are still security
-- invoker (RLS scopes them) and student-only; only the returned columns change.

drop function public.student_canteen_menu(uuid, uuid, integer, integer);
drop function public.student_favorite_menus();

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
  normal_price integer,
  description text,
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
  select m.id, m.name, m.category, m.category_id, m.photo_path, m.normal_price, m.description,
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

create function public.student_favorite_menus()
returns table (
  id uuid,
  name text,
  category text,
  photo_path text,
  normal_price integer,
  description text,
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
  select m.id, m.name, m.category, m.photo_path, m.normal_price, m.description, c.id, c.name,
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

revoke all on function public.student_canteen_menu(uuid, uuid, integer, integer) from public, anon;
revoke all on function public.student_favorite_menus() from public, anon;
grant execute on function public.student_canteen_menu(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.student_favorite_menus() to authenticated;
