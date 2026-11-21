-- Migration: add the ml-v1 quantile range to public.predictions.
-- Never edit old migrations; this is a new file.
--
-- The range is optional: rows written before this migration and stat-v2 rows keep
-- both columns null. A row that has a range must have both ends and a sane order.
-- model_version and method constraints are deliberately untouched: the range is an
-- extra output of the same ml-v1 model, not a new model version.

alter table public.predictions
  add column if not exists predicted_low numeric(10, 2),
  add column if not exists predicted_high numeric(10, 2);

alter table public.predictions drop constraint if exists predictions_range_pair_check;
alter table public.predictions
  add constraint predictions_range_pair_check
  check (
    (predicted_low is null and predicted_high is null)
    or (
      predicted_low is not null
      and predicted_high is not null
      and predicted_low >= 0
      and predicted_low <= predicted_high
    )
  );
