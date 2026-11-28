-- Follow-up 4: the menu photo draft ("Isi dari foto") needs a per-staff daily quota.
--
-- ai_usage and consume_ai_quota were dropped in 20261104000100_followup2.sql together with
-- the OpenRouter listing draft. They come back with a single kind, 'menu_draft':
-- - at most 10 calls per staff account per Asia/Jakarta day (the limit lives in the Edge Function);
-- - the count-and-insert is atomic under a per-user transaction lock, so parallel taps
--   cannot all pass a separate count;
-- - only the service role (inside generate-menu-draft) may read or write the table and
--   call the function. API users get nothing: RLS is on and there are no policies.

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('menu_draft')),
  created_at timestamptz not null default now()
);
create index ai_usage_user_created_idx on public.ai_usage (user_id, created_at);

alter table public.ai_usage enable row level security;

-- No policies on purpose: nobody but the service role (BYPASSRLS) touches this table.
revoke all on public.ai_usage from anon, authenticated;
grant select, insert on public.ai_usage to service_role;

create function public.consume_ai_quota(p_user_id uuid, p_kind text, p_limit integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_since timestamptz :=
    ((pg_catalog.now() at time zone 'Asia/Jakarta')::date)::timestamp at time zone 'Asia/Jakarta';
begin
  if p_user_id is null or p_kind is null or p_limit is null or p_limit < 1 then
    raise exception 'INVALID_INPUT';
  end if;

  -- Serialises concurrent claims of the same user until this transaction ends.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ai_usage:' || p_user_id::text, 0)
  );

  if (
    select count(*) from public.ai_usage u
    where u.user_id = p_user_id and u.kind = p_kind and u.created_at >= v_since
  ) >= p_limit then
    return false;
  end if;

  insert into public.ai_usage (user_id, kind) values (p_user_id, p_kind);
  return true;
end;
$$;

revoke all on function public.consume_ai_quota(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, text, integer) to service_role;
