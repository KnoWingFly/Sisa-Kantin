-- pgTAP test for the predictions quantile range (predicted_low / predicted_high).
-- Verifies the nullable pair, the ordering and the non-negative lower bound.
-- The whole test is rolled back.

begin;
select plan(9);

-- -------------------------------------------------------------------------
-- Columns exist with the expected type
-- -------------------------------------------------------------------------
select has_column('public', 'predictions', 'predicted_low', 'predicted_low column exists');
select has_column('public', 'predictions', 'predicted_high', 'predicted_high column exists');
select col_type_is('public', 'predictions', 'predicted_low', 'numeric(10,2)',
  'predicted_low is numeric(10,2)');
select col_type_is('public', 'predictions', 'predicted_high', 'numeric(10,2)',
  'predicted_high is numeric(10,2)');

-- -------------------------------------------------------------------------
-- Setup: a dedicated menu item inside the seeded Kantin A. A fresh item keeps
-- the inserts independent of whatever predictions the local runs left behind.
-- -------------------------------------------------------------------------
insert into public.menu_items (id, canteen_id, name, normal_price, category)
values (
  'e2000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-00000000000a',
  'Menu uji kuantil',
  15000,
  'Nasi'
);

-- A range with low <= high is accepted.
select lives_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method, backtest_mae, predicted_low, predicted_high)
  values
    ('e2000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 1,
     3.50, 30, 20, 8, true, 'ml-v1', 'lightgbm', 3.50, 1.00, 6.00)
$$, 'a valid predicted_low <= predicted_high range is accepted');

-- Both null is accepted (stat-v2 and rows written before this migration).
select lives_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method, backtest_mae, predicted_low, predicted_high)
  values
    ('e2000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 2,
     4.00, 28, 30, 4, true, 'stat-v2', 'mean_last4', 2.10, null, null)
$$, 'a prediction with both range ends null is accepted');

-- One end without the other is rejected.
select throws_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method, predicted_low, predicted_high)
  values
    ('e2000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 3,
     1.00, 25, 20, 4, false, 'ml-v1', 'lightgbm', 1.00, null)
$$, '23514', null, 'predicted_low without predicted_high is rejected');

-- low > high is rejected.
select throws_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method, predicted_low, predicted_high)
  values
    ('e2000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 4,
     1.00, 25, 20, 4, false, 'ml-v1', 'lightgbm', 5.00, 2.00)
$$, '23514', null, 'predicted_low greater than predicted_high is rejected');

-- A negative lower bound is rejected.
select throws_ok($$
  insert into public.predictions
    (menu_item_id, target_date, predicted_leftover, suggested_production,
     suggested_discount_percent, sample_count, inputs_simulated,
     model_version, method, predicted_low, predicted_high)
  values
    ('e2000000-0000-4000-8000-000000000001',
     (now() at time zone 'Asia/Jakarta')::date + 5,
     1.00, 25, 20, 4, false, 'ml-v1', 'lightgbm', -1.00, 2.00)
$$, '23514', null, 'a negative predicted_low is rejected');

select * from finish();
rollback;
