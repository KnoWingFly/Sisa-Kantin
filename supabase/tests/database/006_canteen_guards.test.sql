-- Daily logs only via the RPC; simulated flag cleared on edit; payload cap; storage names.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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

insert into public.canteens (id, name) values ('c5000000-0000-4000-8000-0000000000a1', 'Guard2 Canteen');
insert into auth.users (id, email, raw_user_meta_data) values
  ('d5000000-0000-4000-8000-000000000003', 'staff@guard2.test', '{"display_name":"Staff"}');
update public.profiles set role = 'canteen', canteen_id = 'c5000000-0000-4000-8000-0000000000a1'
  where id = 'd5000000-0000-4000-8000-000000000003';
insert into public.menu_items (id, canteen_id, name, normal_price) values
  ('e5000000-0000-4000-8000-0000000000a1', 'c5000000-0000-4000-8000-0000000000a1', 'Item', 10000);
-- A simulated (seed-style) log for yesterday.
insert into public.daily_logs (menu_item_id, log_date, produced, sold, is_simulated)
values ('e5000000-0000-4000-8000-0000000000a1', private.today_jakarta() - 1, 30, 20, true);

select ok(not has_table_privilege('authenticated', 'public.daily_logs', 'INSERT'), 'API users have no INSERT on daily_logs');
select ok(not has_table_privilege('authenticated', 'public.daily_logs', 'DELETE'), 'API users have no DELETE on daily_logs');
select ok(
  (select prosecdef from pg_proc where oid = 'public.upsert_daily_logs(date, jsonb)'::regprocedure),
  'upsert_daily_logs is the definer-rights write path'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"d5000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is(
  public.upsert_daily_logs(private.today_jakarta() - 1, '[{"menu_item_id":"e5000000-0000-4000-8000-0000000000a1","produced":31,"sold":29}]'),
  1,
  'staff can correct yesterday''s log'
);
select is(
  pg_temp.error_of(format(
    $f$select public.upsert_daily_logs(private.today_jakarta(), %L::jsonb)$f$,
    jsonb_build_array(jsonb_build_object(
      'menu_item_id', 'e5000000-0000-4000-8000-0000000000a1', 'produced', 1, 'sold', 0,
      'junk', repeat('x', 70000)))
  )),
  'INVALID_INPUT|',
  'payloads over 64 KB are rejected'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'c5000000-0000-4000-8000-0000000000a1/ok-photo.jpg')$$,
  'a well-formed photo name is accepted'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'c5000000-0000-4000-8000-0000000000a1/sub/dir.jpg')$$,
  '42501', null, 'nested folders are rejected'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('listing-photos', 'c5000000-0000-4000-8000-0000000000a1/script.html')$$,
  '42501', null, 'non-image extensions are rejected'
);
select throws_ok(
  $$update storage.objects set name = 'c5000000-0000-4000-8000-0000000000a1/renamed.svg' where name = 'c5000000-0000-4000-8000-0000000000a1/ok-photo.jpg'$$,
  '42501', null, 'renaming to a non-image name is rejected'
);
reset role;

select is(
  (select produced || '/' || sold || '/' || is_simulated from public.daily_logs
   where menu_item_id = 'e5000000-0000-4000-8000-0000000000a1' and log_date = private.today_jakarta() - 1),
  '31/29/false',
  'staff-edited values replace the simulated row and clear the simulated flag'
);
select ok(
  not exists (select 1 from public.daily_logs where menu_item_id = 'e5000000-0000-4000-8000-0000000000a1' and log_date = private.today_jakarta()),
  'the rejected oversized batch wrote nothing'
);

select * from finish();
rollback;
