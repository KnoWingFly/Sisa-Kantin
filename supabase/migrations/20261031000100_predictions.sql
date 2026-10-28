-- Phase 4: stored predictions.
-- API users (authenticated/anon) can only READ predictions, scoped by RLS
-- (predictions_select from Phase 1: owning canteen and admins). They have no
-- INSERT/UPDATE/DELETE. The predict-surplus Edge Function computes values from
-- logs it read under the caller's RLS scope and writes them server-side, so stored
-- predictions (including inputs_simulated) cannot be forged by a canteen.
-- (No grants are added here: Phase 1 already revoked writes on predictions.)

-- Values the baseline can produce; anything else is rejected for every writer.
alter table public.predictions add constraint predictions_discount_tier_check
  check (suggested_discount_percent in (20, 30, 40, 50));
alter table public.predictions add constraint predictions_sample_count_range
  check (sample_count between 1 and 1000);
alter table public.predictions add constraint predictions_model_version_known
  check (model_version in ('baseline-v1'));
-- A prediction is for a day after the day it was computed, at most 7 days ahead (Asia/Jakarta).
alter table public.predictions add constraint predictions_target_window
  check (
    target_date > (created_at at time zone 'Asia/Jakarta')::date
    and target_date <= (created_at at time zone 'Asia/Jakarta')::date + 7
  );

-- Re-running the function updates values in place; a row is never re-keyed.
create function private.guard_prediction_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.menu_item_id <> old.menu_item_id or new.target_date <> old.target_date
     or new.model_version <> old.model_version then
    raise exception 'INVALID_INPUT';
  end if;
  new.created_at := now();
  return new;
end;
$$;
revoke all on function private.guard_prediction_update() from public;

create trigger predictions_guard_update
  before update on public.predictions
  for each row execute function private.guard_prediction_update();
