-- pgTAP test for the ml-v1 migration.
-- Verifies that model_version = 'ml-v1' and method = 'lightgbm' are accepted,
-- and that unknown values are still rejected.

begin;
select plan(6);

-- -------------------------------------------------------------------------
-- Setup: a dedicated menu item inside the seeded Kantin A. The whole test is
-- rolled back, and a fresh item keeps the inserts independent of whatever
-- predictions the local integration runs left behind.
-- -------------------------------------------------------------------------
insert into public.menu_items (id, canteen_id, name, normal_price, category)
values (
  'e1000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-00000000000a',
  'Menu uji ml-v1',
  15000,
  'Nasi'
);

-- ml-v1 prediction must be accepted
select lives_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method, backtest_mae)
  values
    ('e1000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 1,
     3.50, 30, 20, 8, true, 'ml-v1', 'lightgbm', 3.50)
$$, 'insert with model_version=ml-v1 and method=lightgbm succeeds');

-- stat-v2 still works
select lives_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method, backtest_mae)
  values
    ('e1000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 2,
     4.00, 28, 30, 4, true, 'stat-v2', 'mean_last4', 2.10)
$$, 'insert with model_version=stat-v2 still works after migration');

-- unknown model_version must be rejected
select throws_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method)
  values
    ('e1000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 3,
     1.00, 25, 20, 4, false, 'unknown-v99', 'mean_last4')
$$, '23514', null, 'unknown model_version is still rejected');

-- unknown method must be rejected
select throws_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method)
  values
    ('e1000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 4,
     1.00, 25, 20, 4, false, 'ml-v1', 'random_forest')
$$, '23514', null, 'unknown method is still rejected');

-- ml-v1 row is readable
select is(
  (select model_version from public.predictions
   where menu_item_id = 'e1000000-0000-4000-8000-000000000001'
     and model_version = 'ml-v1'
   limit 1),
  'ml-v1',
  'ml-v1 row is readable'
);

-- ml-v1 row has method = lightgbm
select is(
  (select method from public.predictions
   where menu_item_id = 'e1000000-0000-4000-8000-000000000001'
     and model_version = 'ml-v1'
   limit 1),
  'lightgbm',
  'ml-v1 row has method lightgbm'
);

select * from finish();
rollback;
