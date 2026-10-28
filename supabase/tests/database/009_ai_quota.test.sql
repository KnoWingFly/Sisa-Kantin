-- Daily AI quota: only the service role may take slots; the limit holds per Jakarta day.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d9000000-0000-4000-8000-000000000001', 'q1@quota.test', '{"display_name":"Q1"}'),
  ('d9000000-0000-4000-8000-000000000002', 'q2@quota.test', '{"display_name":"Q2"}');

select ok(not has_function_privilege('anon', 'public.consume_ai_quota(uuid, text, integer)', 'EXECUTE'), 'anon cannot take AI slots');
select ok(not has_function_privilege('authenticated', 'public.consume_ai_quota(uuid, text, integer)', 'EXECUTE'), 'users cannot take AI slots themselves');
select ok(has_function_privilege('service_role', 'public.consume_ai_quota(uuid, text, integer)', 'EXECUTE'), 'the service role can');
select ok(
  not (select prosecdef from pg_proc where oid = 'public.consume_ai_quota(uuid, text, integer)'::regprocedure),
  'consume_ai_quota is security invoker'
);

set local role service_role;
-- An old row (yesterday in Jakarta) does not count towards today.
insert into public.ai_usage (user_id, kind, created_at)
  values ('d9000000-0000-4000-8000-000000000001', 'listing_draft', now() - interval '2 days');
select ok(public.consume_ai_quota('d9000000-0000-4000-8000-000000000001', 'listing_draft', 2), 'first slot');
select ok(public.consume_ai_quota('d9000000-0000-4000-8000-000000000001', 'listing_draft', 2), 'second slot');
select ok(not public.consume_ai_quota('d9000000-0000-4000-8000-000000000001', 'listing_draft', 2), 'third call is refused at limit 2');
select is(
  (select count(*)::int from public.ai_usage where user_id = 'd9000000-0000-4000-8000-000000000001'),
  3, 'a refused call records nothing'
);
select ok(public.consume_ai_quota('d9000000-0000-4000-8000-000000000002', 'listing_draft', 2), 'other users have their own quota');
select throws_ok(
  $$ select public.consume_ai_quota('d9000000-0000-4000-8000-000000000002', 'listing_draft', 0) $$,
  'P0001', 'INVALID_INPUT', 'a limit below 1 is rejected'
);
select throws_ok(
  $$ select public.consume_ai_quota('d9000000-0000-4000-8000-000000000002', 'other', 5) $$,
  '23514', null, 'unknown kinds are rejected by the table check'
);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"d9000000-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.consume_ai_quota('d9000000-0000-4000-8000-000000000001', 'listing_draft', 100) $$,
  '42501', null, 'a signed-in user gets permission denied'
);
reset role;

select * from finish();
rollback;
