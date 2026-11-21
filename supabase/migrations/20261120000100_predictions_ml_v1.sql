-- Migration: allow model_version = 'ml-v1' and method = 'lightgbm' in predictions.
-- Never edit old migrations; this is a new file.

-- Drop the existing check constraints and recreate them to include the new values.
alter table public.predictions drop constraint predictions_model_version_known;
alter table public.predictions add constraint predictions_model_version_known
  check (model_version in ('baseline-v1', 'stat-v2', 'ml-v1'));

-- method constraint was added in 20261104000100_followup2.sql as a column check.
-- Drop it and recreate including 'lightgbm'.
alter table public.predictions drop constraint if exists predictions_method_check;
alter table public.predictions
  add constraint predictions_method_check
  check (method is null or method in ('mean_last4', 'weighted', 'ses', 'mean_all', 'lightgbm'));
