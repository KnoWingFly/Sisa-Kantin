alter table public.daily_logs
  add column picked_up integer not null default 0,
  add constraint daily_logs_picked_up_nonnegative check (picked_up >= 0);

with pickups as (
  select
    l.menu_item_id,
    (o.picked_up_at at time zone 'Asia/Jakarta')::date as log_date,
    sum(o.quantity)::integer as portions
  from public.orders o
  join public.listings l on l.id = o.listing_id
  where o.status = 'picked_up'
  group by l.menu_item_id, (o.picked_up_at at time zone 'Asia/Jakarta')::date
)
update public.daily_logs dl
set picked_up = pickups.portions
from pickups
where dl.menu_item_id = pickups.menu_item_id and dl.log_date = pickups.log_date;

alter table public.daily_logs drop column leftover;
alter table public.daily_logs
  add column leftover integer generated always as (greatest(produced - sold - picked_up, 0)) stored not null;

create function private.record_pickup_in_daily_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_menu_item_id uuid;
begin
  select l.menu_item_id
  into v_menu_item_id
  from public.listings l
  where l.id = new.listing_id;

  if not found then
    raise exception 'LISTING_NOT_FOUND';
  end if;

  insert into public.daily_logs (menu_item_id, log_date, produced, sold, picked_up)
  values (
    v_menu_item_id,
    (new.picked_up_at at time zone 'Asia/Jakarta')::date,
    0,
    0,
    new.quantity
  )
  on conflict (menu_item_id, log_date)
  do update set picked_up = public.daily_logs.picked_up + excluded.picked_up;

  return new;
end;
$$;

revoke all on function private.record_pickup_in_daily_log() from public, anon, authenticated;

create trigger orders_record_pickup_in_daily_log
  after update of status on public.orders
  for each row
  when (old.status is distinct from new.status and new.status = 'picked_up')
  execute function private.record_pickup_in_daily_log();
