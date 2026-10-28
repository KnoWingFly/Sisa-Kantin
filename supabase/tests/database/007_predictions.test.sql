-- predictions: API users can only read (own canteen / admin); only the server writes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into public.canteens (id, name) values
  ('c6000000-0000-4000-8000-0000000000a1', 'Pred A'),
  ('c6000000-0000-4000-8000-0000000000b1', 'Pred B');
insert into auth.users (id, email, raw_user_meta_data) values
  ('d6000000-0000-4000-8000-000000000001', 'stu@pred.test', '{"display_name":"Stu"}'),
  ('d6000000-0000-4000-8000-000000000003', 'a@pred.test', '{"display_name":"A"}'),
  ('d6000000-0000-4000-8000-000000000004', 'b@pred.test', '{"display_name":"B"}'),
  ('d6000000-0000-4000-8000-000000000005', 'adm@pred.test', '{"display_name":"Adm"}');
update public.profiles set role = 'canteen', canteen_id = 'c6000000-0000-4000-8000-0000000000a1'
  where id = 'd6000000-0000-4000-8000-000000000003';
update public.profiles set role = 'canteen', canteen_id = 'c6000000-0000-4000-8000-0000000000b1'
  where id = 'd6000000-0000-4000-8000-000000000004';
update public.profiles set role = 'admin' where id = 'd6000000-0000-4000-8000-000000000005';
insert into public.menu_items (id, canteen_id, name, normal_price) values
  ('e6000000-0000-4000-8000-0000000000a1', 'c6000000-0000-4000-8000-0000000000a1', 'A1', 10000),
  ('e6000000-0000-4000-8000-0000000000b1', 'c6000000-0000-4000-8000-0000000000b1', 'B1', 10000);

-- Server-side write (as the Edge Function does with the service role), then a re-run.
select lives_ok(
  $$insert into public.predictions (menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, sample_count, inputs_simulated, model_version)
    values ('e6000000-0000-4000-8000-0000000000a1', private.today_jakarta() + 1, 3.5, 27, 30, 4, true, 'baseline-v1')$$,
  'the server can store a prediction'
);
select lives_ok(
  $$insert into public.predictions (menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, sample_count, inputs_simulated, model_version)
    values ('e6000000-0000-4000-8000-0000000000a1', private.today_jakarta() + 1, 4, 28, 40, 4, true, 'baseline-v1')
    on conflict (menu_item_id, target_date, model_version) do update set predicted_leftover = excluded.predicted_leftover,
      suggested_production = excluded.suggested_production, suggested_discount_percent = excluded.suggested_discount_percent,
      sample_count = excluded.sample_count, inputs_simulated = excluded.inputs_simulated$$,
  're-running updates the same row (idempotent)'
);
select is((select count(*)::int from public.predictions where menu_item_id = 'e6000000-0000-4000-8000-0000000000a1'), 1, 'one row per item, date and model');
select is((select suggested_discount_percent from public.predictions where menu_item_id = 'e6000000-0000-4000-8000-0000000000a1'), 40, 'the re-run replaced the values');

-- Invariants for every writer.
select throws_ok(
  $$insert into public.predictions (menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, sample_count, model_version)
    values ('e6000000-0000-4000-8000-0000000000a1', private.today_jakarta() + 2, 1, 1, 35, 3, 'baseline-v1')$$,
  '23514', null, 'only the four discount tiers are accepted'
);
select throws_ok(
  $$insert into public.predictions (menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, sample_count, model_version)
    values ('e6000000-0000-4000-8000-0000000000a1', private.today_jakarta(), 1, 1, 20, 3, 'baseline-v1')$$,
  '23514', null, 'predictions are only for future days'
);
select throws_ok(
  $$insert into public.predictions (menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, sample_count, model_version)
    values ('e6000000-0000-4000-8000-0000000000a1', private.today_jakarta() + 30, 1, 1, 20, 3, 'baseline-v1')$$,
  '23514', null, 'predictions are at most 7 days ahead'
);
select throws_ok(
  $$insert into public.predictions (menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, sample_count, model_version)
    values ('e6000000-0000-4000-8000-0000000000a1', private.today_jakarta() + 2, 1, 1, 20, 3, 'ai-v1')$$,
  '23514', null, 'unknown model versions are rejected'
);
select throws_ok(
  $$update public.predictions set target_date = private.today_jakarta() + 3 where menu_item_id = 'e6000000-0000-4000-8000-0000000000a1'$$,
  'P0001', 'INVALID_INPUT', 'a stored prediction cannot be moved to another day'
);

-- API users: read-only and scoped.
select ok(not has_table_privilege('authenticated', 'public.predictions', 'INSERT'), 'API users have no INSERT on predictions');
select ok(not has_table_privilege('authenticated', 'public.predictions', 'UPDATE'), 'API users have no UPDATE on predictions');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d6000000-0000-4000-8000-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.predictions where menu_item_id = 'e6000000-0000-4000-8000-0000000000a1'), 1, 'canteen A reads its own prediction');
select throws_ok(
  $$insert into public.predictions (menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, sample_count, inputs_simulated, model_version)
    values ('e6000000-0000-4000-8000-0000000000a1', private.today_jakarta() + 2, 0, 1, 20, 3, false, 'baseline-v1')$$,
  '42501', null, 'canteen A cannot write predictions directly (not even its own)'
);
select throws_ok(
  $$update public.predictions set inputs_simulated = false where menu_item_id = 'e6000000-0000-4000-8000-0000000000a1'$$,
  '42501', null, 'canteen A cannot clear the simulated flag'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d6000000-0000-4000-8000-000000000004","role":"authenticated"}';
select is_empty('select 1 from public.predictions where menu_item_id = ''e6000000-0000-4000-8000-0000000000a1''', 'canteen B cannot read canteen A predictions');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d6000000-0000-4000-8000-000000000001","role":"authenticated"}';
select is_empty('select 1 from public.predictions', 'students cannot read predictions');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d6000000-0000-4000-8000-000000000005","role":"authenticated"}';
select is((select count(*)::int from public.predictions where menu_item_id = 'e6000000-0000-4000-8000-0000000000a1'), 1, 'admins can read predictions');
reset role;

select * from finish();
rollback;
