-- Phase 5: atomic per-user daily AI quota.
--
-- The Edge Function used to count today's ai_usage rows and insert one later;
-- parallel requests could all pass the count. This function takes a per-user
-- transaction lock, counts, and inserts in one call, so at most p_limit calls
-- per Asia/Jakarta day get through. Only the service role (inside the Edge
-- Function) may call it; users can still read only their own rows (RLS).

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
