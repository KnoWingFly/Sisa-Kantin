-- Phase 1: role helpers, profile triggers, integrity triggers and RLS policies.
-- Every public table has RLS enabled and is default-deny; only the policies below grant access.

-- ---------------------------------------------------------------------------
-- Role helpers. SECURITY DEFINER so policies can read profiles without
-- recursing into the profiles policies. They only ever describe the caller.
-- ---------------------------------------------------------------------------
create function private.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid());
$$;

create function private.current_canteen_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.canteen_id from public.profiles p where p.id = (select auth.uid()) and p.role = 'canteen';
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.role = 'admin' from public.profiles p where p.id = (select auth.uid())), false);
$$;

revoke all on function private.current_user_role() from public;
revoke all on function private.current_canteen_id() from public;
revoke all on function private.is_admin() from public;
grant execute on function private.current_user_role() to authenticated;
grant execute on function private.current_canteen_id() to authenticated;
grant execute on function private.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- New auth user -> student profile. Role is never read from user metadata.
-- ---------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80);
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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Users can never change role or canteen_id through the API. Only privileged
-- database roles (SQL editor / migrations / seed) can assign them.
-- ---------------------------------------------------------------------------
create function private.prevent_profile_privilege_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.canteen_id is distinct from old.canteen_id
      or new.id is distinct from old.id)
     and current_user in ('authenticated', 'anon') then
    raise exception 'NOT_ALLOWED' using errcode = '42501', detail = 'role and canteen_id are not user-editable';
  end if;
  return new;
end;
$$;
revoke all on function private.prevent_profile_privilege_change() from public;

create trigger profiles_prevent_privilege_change
  before update on public.profiles
  for each row execute function private.prevent_profile_privilege_change();

-- ---------------------------------------------------------------------------
-- Listing price must stay below the menu item's normal price.
-- ---------------------------------------------------------------------------
create function private.check_listing_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_normal integer;
begin
  select m.normal_price into v_normal from public.menu_items m where m.id = new.menu_item_id;
  if v_normal is null or new.discount_price >= v_normal then
    raise exception 'INVALID_PRICE' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.check_listing_price() from public;

create trigger listings_check_price
  before insert or update of discount_price, menu_item_id on public.listings
  for each row execute function private.check_listing_price();

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.touch_updated_at() from public;

create trigger daily_logs_touch_updated_at
  before update on public.daily_logs
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges: anon gets nothing on app tables. Authenticated gets table
-- privileges, and RLS decides which rows. Profile updates are column-limited.
-- ---------------------------------------------------------------------------
revoke all on public.canteens, public.profiles, public.menu_items, public.daily_logs,
  public.listings, public.orders, public.predictions, public.ai_usage from anon;

revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name, preferred_language) on public.profiles to authenticated;

-- Writes to these tables happen only through RPCs / Edge Functions (later phases).
revoke insert, update, delete on public.canteens, public.listings, public.orders,
  public.predictions, public.ai_usage from authenticated;

alter table public.canteens enable row level security;
alter table public.profiles enable row level security;
alter table public.menu_items enable row level security;
alter table public.daily_logs enable row level security;
alter table public.listings enable row level security;
alter table public.orders enable row level security;
alter table public.predictions enable row level security;
alter table public.ai_usage enable row level security;

-- canteens: any signed-in user sees active canteens; staff see their own; admin sees all.
create policy canteens_select on public.canteens
  for select to authenticated
  using (is_active or id = (select private.current_canteen_id()) or (select private.is_admin()));

-- profiles: own row; admin sees all.
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- menu_items: active items are readable (prices shown on listings);
-- canteen staff manage their own canteen's items.
create policy menu_items_select on public.menu_items
  for select to authenticated
  using (
    is_active
    or canteen_id = (select private.current_canteen_id())
    or (select private.is_admin())
  );

create policy menu_items_insert_own on public.menu_items
  for insert to authenticated
  with check (canteen_id = (select private.current_canteen_id()));

create policy menu_items_update_own on public.menu_items
  for update to authenticated
  using (canteen_id = (select private.current_canteen_id()))
  with check (canteen_id = (select private.current_canteen_id()));

create policy menu_items_delete_own on public.menu_items
  for delete to authenticated
  using (canteen_id = (select private.current_canteen_id()));

-- daily_logs: only the owning canteen (and admin read).
create policy daily_logs_select on public.daily_logs
  for select to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1 from public.menu_items m
      where m.id = daily_logs.menu_item_id and m.canteen_id = (select private.current_canteen_id())
    )
  );

create policy daily_logs_insert_own on public.daily_logs
  for insert to authenticated
  with check (
    exists (
      select 1 from public.menu_items m
      where m.id = daily_logs.menu_item_id and m.canteen_id = (select private.current_canteen_id())
    )
  );

create policy daily_logs_update_own on public.daily_logs
  for update to authenticated
  using (
    exists (
      select 1 from public.menu_items m
      where m.id = daily_logs.menu_item_id and m.canteen_id = (select private.current_canteen_id())
    )
  )
  with check (
    exists (
      select 1 from public.menu_items m
      where m.id = daily_logs.menu_item_id and m.canteen_id = (select private.current_canteen_id())
    )
  );

create policy daily_logs_delete_own on public.daily_logs
  for delete to authenticated
  using (
    exists (
      select 1 from public.menu_items m
      where m.id = daily_logs.menu_item_id and m.canteen_id = (select private.current_canteen_id())
    )
  );

-- listings: anyone signed in sees active listings; owning canteen and admin see all of theirs.
create policy listings_select on public.listings
  for select to authenticated
  using (
    status = 'active'
    or canteen_id = (select private.current_canteen_id())
    or (select private.is_admin())
  );

-- orders: students see their own; the canteen sees orders on its listings; admin sees all.
create policy orders_select on public.orders
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or (select private.is_admin())
    or exists (
      select 1 from public.listings l
      where l.id = orders.listing_id and l.canteen_id = (select private.current_canteen_id())
    )
  );

-- predictions: owning canteen and admin.
create policy predictions_select on public.predictions
  for select to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1 from public.menu_items m
      where m.id = predictions.menu_item_id and m.canteen_id = (select private.current_canteen_id())
    )
  );

-- ai_usage: users see only their own usage rows.
create policy ai_usage_select_own on public.ai_usage
  for select to authenticated
  using (user_id = (select auth.uid()));
