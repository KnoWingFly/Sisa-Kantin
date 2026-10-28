-- Phase 3 hardening (from the Phase 3 security and spec reviews).

-- ---------------------------------------------------------------------------
-- Daily logs: upsert_daily_logs becomes the only write path, so its rules
-- (today or up to 7 days back, batch limits, ownership) cannot be skipped by
-- writing to the table directly. It runs with definer rights and checks the
-- caller's canteen itself.
-- ---------------------------------------------------------------------------
revoke insert, update, delete on public.daily_logs from authenticated;

create or replace function public.upsert_daily_logs(p_log_date date, p_entries jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_entries constant integer := 200;
  c_max_days_back constant integer := 7;
  c_max_payload_bytes constant integer := 65536;
  v_canteen uuid := private.current_canteen_id();
  v_today date := private.today_jakarta();
  v_rows jsonb;
  v_count integer;
begin
  if v_canteen is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_log_date is null or p_log_date > v_today or p_log_date < v_today - c_max_days_back then
    raise exception 'INVALID_INPUT' using hint = 'LOG_DATE';
  end if;
  if p_entries is null or pg_column_size(p_entries) > c_max_payload_bytes
     or jsonb_typeof(p_entries) <> 'array'
     or jsonb_array_length(p_entries) = 0 or jsonb_array_length(p_entries) > c_max_entries then
    raise exception 'INVALID_INPUT';
  end if;

  -- Parse once into exactly the three known fields; anything else is dropped.
  begin
    select coalesce(jsonb_agg(jsonb_build_object(
             'menu_item_id', e.menu_item_id, 'produced', e.produced, 'sold', e.sold)), '[]'::jsonb)
    into v_rows
    from jsonb_to_recordset(p_entries) as e(menu_item_id uuid, produced integer, sold integer);
  exception when others then
    raise exception 'INVALID_INPUT';
  end;

  if exists (
    select 1 from jsonb_to_recordset(v_rows) as e(menu_item_id uuid, produced integer, sold integer)
    where e.menu_item_id is null or e.produced is null or e.sold is null
       or e.produced < 0 or e.sold < 0 or e.produced > 100000
  ) then
    raise exception 'INVALID_INPUT';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(v_rows) as e(menu_item_id uuid, produced integer, sold integer)
    where e.sold > e.produced
  ) then
    raise exception 'INVALID_INPUT' using hint = 'SOLD_GT_PRODUCED';
  end if;
  if (select count(distinct e.menu_item_id) <> count(*)
      from jsonb_to_recordset(v_rows) as e(menu_item_id uuid)) then
    raise exception 'INVALID_INPUT' using hint = 'DUPLICATE_ITEM';
  end if;
  -- Ownership: every item must belong to the caller's canteen (definer rights skip RLS).
  if exists (
    select 1 from jsonb_to_recordset(v_rows) as e(menu_item_id uuid)
    where not exists (
      select 1 from public.menu_items m where m.id = e.menu_item_id and m.canteen_id = v_canteen
    )
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  -- Values typed by staff are real data: an edited simulated row stops being simulated.
  insert into public.daily_logs (menu_item_id, log_date, produced, sold, is_simulated)
  select e.menu_item_id, p_log_date, e.produced, e.sold, false
  from jsonb_to_recordset(v_rows) as e(menu_item_id uuid, produced integer, sold integer)
  on conflict (menu_item_id, log_date)
  do update set produced = excluded.produced, sold = excluded.sold, is_simulated = false;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.upsert_daily_logs(date, jsonb) from public, anon;
grant execute on function public.upsert_daily_logs(date, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: staff may only create "<canteen>/<name>.<jpg|jpeg|png|webp>" objects
-- (no nested folders, no other extensions), matching what listings can link.
-- ---------------------------------------------------------------------------
drop policy listing_photos_insert on storage.objects;
create policy listing_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
    and name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,180}\.(jpg|jpeg|png|webp)$'
  );

drop policy listing_photos_update on storage.objects;
create policy listing_photos_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
  )
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select private.current_canteen_id())::text
    and name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,180}\.(jpg|jpeg|png|webp)$'
  );
