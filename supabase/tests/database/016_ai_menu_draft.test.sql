-- Follow-up 4: the menu draft quota table and function.
-- ai_usage and consume_ai_quota return with kind 'menu_draft': service-role only,
-- atomic per-user daily limit, and nothing readable or writable through the API.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d6000000-0000-4000-8000-000000000001', 'staff.quota.a@test.local', '{"display_name":"Quota A"}'),
  ('d6000000-0000-4000-8000-000000000002', 'staff.quota.b@test.local', '{"display_name":"Quota B"}');

-- ---------------------------------------------------------------------------
-- Privileges: API roles get nothing; only the service role may use it.
-- ---------------------------------------------------------------------------
select is(
  has_table_privilege('authenticated', 'public.ai_usage', 'SELECT'), false,
  'authenticated cannot read ai_usage'
);
select is(
  has_table_privilege('authenticated', 'public.ai_usage', 'INSERT'), false,
  'authenticated cannot insert ai_usage'
);
select is(
  has_table_privilege('authenticated', 'public.ai_usage', 'UPDATE'), false,
  'authenticated cannot update ai_usage'
);
select is(
  has_table_privilege('authenticated', 'public.ai_usage', 'DELETE'), false,
  'authenticated cannot delete ai_usage'
);
select is(
  has_table_privilege('anon', 'public.ai_usage', 'SELECT'), false,
  'anon cannot read ai_usage'
);
select is(
  has_function_privilege('authenticated', 'public.consume_ai_quota(uuid, text, integer)', 'EXECUTE'),
  false,
  'authenticated cannot execute consume_ai_quota'
);
select is(
  has_function_privilege('anon', 'public.consume_ai_quota(uuid, text, integer)', 'EXECUTE'),
  false,
  'anon cannot execute consume_ai_quota'
);
select is(
  has_function_privilege('service_role', 'public.consume_ai_quota(uuid, text, integer)', 'EXECUTE'),
  true,
  'service_role can execute consume_ai_quota'
);
select is(
  has_table_privilege('service_role', 'public.ai_usage', 'SELECT'), true,
  'service_role can read ai_usage'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.ai_usage'::regclass), true,
  'ai_usage has RLS enabled'
);
select is(
  (select count(*)::int from pg_policies
   where schemaname = 'public' and tablename = 'ai_usage'),
  0,
  'ai_usage has no API policies'
);

-- ---------------------------------------------------------------------------
-- Input checks.
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.consume_ai_quota('d6000000-0000-4000-8000-000000000001', 'menu_draft', 0) $$,
  'P0001', 'INVALID_INPUT',
  'a limit below 1 is rejected'
);
select throws_ok(
  $$ select public.consume_ai_quota(null, 'menu_draft', 10) $$,
  'P0001', 'INVALID_INPUT',
  'a null user is rejected'
);
select throws_ok(
  $$ insert into public.ai_usage (user_id, kind)
     values ('d6000000-0000-4000-8000-000000000001', 'other') $$,
  '23514', null,
  'only the menu_draft kind is allowed'
);

-- ---------------------------------------------------------------------------
-- The daily limit: ten claims, then false. A second account has its own ten.
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from generate_series(1, 10) g
   where public.consume_ai_quota('d6000000-0000-4000-8000-000000000001', 'menu_draft', 10)),
  10,
  'the first ten claims of the day succeed'
);
select is(
  public.consume_ai_quota('d6000000-0000-4000-8000-000000000001', 'menu_draft', 10),
  false,
  'the eleventh claim is refused'
);
select is(
  (select count(*)::int from public.ai_usage
   where user_id = 'd6000000-0000-4000-8000-000000000001'),
  10,
  'a refused claim writes no row'
);
select is(
  public.consume_ai_quota('d6000000-0000-4000-8000-000000000002', 'menu_draft', 10),
  true,
  'another account still has its own quota'
);

-- Yesterday's rows do not count against today (Asia/Jakarta calendar day).
update public.ai_usage
  set created_at = created_at - interval '1 day'
  where user_id = 'd6000000-0000-4000-8000-000000000001';
select is(
  public.consume_ai_quota('d6000000-0000-4000-8000-000000000001', 'menu_draft', 10),
  true,
  'a new Jakarta day starts a fresh quota'
);
select is(
  (select count(*)::int from public.ai_usage
   where user_id = 'd6000000-0000-4000-8000-000000000001'),
  11,
  'history is kept across days'
);

select * from finish();
rollback;
