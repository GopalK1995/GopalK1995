-- pgTAP for 0034_ai_usage_reserve (AUD-072). Branch DB only: node scripts/run-pgtap.mjs supabase/tests/0034_ai_usage_reserve.test.sql
-- One transaction, rolled back. True parallelism cannot be produced inside one transaction; the lock is covered structurally (the function
-- takes pg_advisory_xact_lock) and the cap arithmetic by sequential reservations that count each other's PENDING rows.
begin;
select no_plan();

insert into public.tenants (id, slug, name, brand_name) values
  ('10000000-0000-4000-8000-000000003401', 'tap34-a', 'Tap34 A', 'Tap34 A'),
  ('10000000-0000-4000-8000-000000003402', 'tap34-b', 'Tap34 B', 'Tap34 B');
insert into public.workspaces (id, tenant_id, name, slug) values
  ('20000000-0000-4000-8000-000000003401', '10000000-0000-4000-8000-000000003401', 'Tap34 A ws', 'tap34-a-ws'),
  ('20000000-0000-4000-8000-000000003402', '10000000-0000-4000-8000-000000003402', 'Tap34 B ws', 'tap34-b-ws');
insert into auth.users (id, email, email_confirmed_at, aud, role, raw_app_meta_data)
select u, 'tap34-' || right(u::text, 2) || '@verify.example', now(), 'authenticated', 'authenticated', '{}'::jsonb
  from unnest(array['a3400000-0000-4000-8000-000000000001', 'a3400000-0000-4000-8000-000000000002', 'a3400000-0000-4000-8000-000000000003']::uuid[]) u;
insert into public.profiles (id, full_name, email)
select id, 'Tap34 ' || right(id::text, 2), email from auth.users where email like 'tap34-%@verify.example' on conflict (id) do nothing;
insert into public.memberships (user_id, workspace_id, role) values
  ('a3400000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000003401', 'owner'),
  ('a3400000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000003401', 'sales_rep'),
  ('a3400000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000003402', 'owner');

create function pg_temp.act(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.jwt.claim.sub', u::text, true);
  execute 'set local role authenticated';
end $f$;
create function pg_temp.res(u uuid, tenant uuid, ws uuid, est_in int, est_out int) returns jsonb language sql as $f$
  select public.ai_usage_reserve(tenant, ws, u, 'user', 'reply_draft', 'anthropic', 'm1', est_in, est_out) $f$;

-- ---------- structure ----------
select has_column('public', 'ai_usage', 'status', 'ai_usage has a status column');
select ok(exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ai_usage_reserve' and p.prosecdef), 'reserve is SECURITY DEFINER');
select ok(pg_get_functiondef('public.ai_usage_reserve(uuid,uuid,uuid,text,text,text,text,int,int)'::regprocedure) like '%pg_advisory_xact_lock%', 'reserve serialises per tenant with an advisory lock');
select ok(not has_function_privilege('anon', 'public.ai_usage_reserve(uuid,uuid,uuid,text,text,text,text,int,int)', 'execute') and has_function_privilege('authenticated', 'public.ai_usage_reserve(uuid,uuid,uuid,text,text,text,text,int,int)', 'execute'), 'reserve: authenticated only');
select ok(not has_function_privilege('authenticated', 'public.ai_usage_expire_pending()', 'execute') and has_function_privilege('service_role', 'public.ai_usage_expire_pending()', 'execute'), 'expire_pending is service_role only');
select ok(not has_table_privilege('authenticated', 'public.ai_usage', 'update') and not has_table_privilege('authenticated', 'public.ai_usage', 'delete'), 'ai_usage is still append-only for clients');

-- ---------- token cap: pending rows count, so the third reservation is refused ----------
select pg_temp.act('a3400000-0000-4000-8000-000000000001');
update public.ai_policies set monthly_token_cap = 1000, monthly_call_cap = null, per_user_daily_cap = null where tenant_id = '10000000-0000-4000-8000-000000003401';
select is((pg_temp.res('a3400000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 100, 400) ->> 'allowed')::boolean, true, 'first reservation (500 of 1000) is allowed');
select is((pg_temp.res('a3400000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 100, 300) ->> 'allowed')::boolean, true, 'second (900 of 1000) is allowed');
select is(pg_temp.res('a3400000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 100, 100) ->> 'reason', 'monthly_tokens', 'third (would reach 1100) is refused: pending rows count');
select is((select count(*) from public.ai_usage where tenant_id = '10000000-0000-4000-8000-000000003401' and status = 'pending'), 2::bigint, 'a refused reservation inserts nothing');
select is((public.ai_cap_status('10000000-0000-4000-8000-000000003401') -> 'usage' ->> 'tokens_month')::int, 900, 'ai_cap_status sees the reserved tokens at once');

-- ---------- settle replaces the estimate; refund frees the budget ----------
select is(public.ai_usage_settle((select id from public.ai_usage where status = 'pending' order by id limit 1), (select at from public.ai_usage where status = 'pending' order by id limit 1), 50, 20, 123, 80), true, 'settle succeeds for the owner of a pending row');
select is((select input_tokens + output_tokens from public.ai_usage where status = 'settled' and cost_micro_usd = 123), 70, 'the real tokens replaced the 500 estimate');
select is(public.ai_usage_settle((select id from public.ai_usage where status = 'settled' and cost_micro_usd = 123), (select at from public.ai_usage where status = 'settled' and cost_micro_usd = 123), 1, 1, 1, 1), false, 'a settled row cannot be settled again');
select is((pg_temp.res('a3400000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 100, 100) ->> 'allowed')::boolean, true, 'after settling lower than estimated, budget is available again (470 + 200)');
select is(public.ai_usage_refund((select id from public.ai_usage where status = 'pending' order by id desc limit 1), (select at from public.ai_usage where status = 'pending' order by id desc limit 1)), true, 'refund removes a pending row');
select is((select count(*) from public.ai_usage where tenant_id = '10000000-0000-4000-8000-000000003401'), 2::bigint, 'one settled and one pending row remain');

-- ---------- call caps ----------
update public.ai_policies set monthly_token_cap = null, monthly_call_cap = 3 where tenant_id = '10000000-0000-4000-8000-000000003401';
select is((pg_temp.res('a3400000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 1, 1) ->> 'allowed')::boolean, true, 'third call of a 3-call cap is allowed');
select is(pg_temp.res('a3400000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 1, 1) ->> 'reason', 'monthly_calls', 'the fourth is refused');

-- ---------- authorisation ----------
select throws_ok($$select public.ai_usage_reserve('10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 'a3400000-0000-4000-8000-000000000002', 'user', 'reply_draft', 'anthropic', 'm1', 1, 1)$$, '42501', null, 'cannot reserve as someone else');
select throws_ok($$select public.ai_usage_reserve('10000000-0000-4000-8000-000000003402', '20000000-0000-4000-8000-000000003402', 'a3400000-0000-4000-8000-000000000001', 'user', 'reply_draft', 'anthropic', 'm1', 1, 1)$$, '42501', null, 'cannot reserve in another tenant');
select throws_ok($$select public.ai_usage_reserve('10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003402', 'a3400000-0000-4000-8000-000000000001', 'user', 'reply_draft', 'anthropic', 'm1', 1, 1)$$, '42501', null, 'workspace must belong to the tenant');
select throws_ok($$select public.ai_usage_reserve('10000000-0000-4000-8000-000000003401', '20000000-0000-4000-8000-000000003401', 'a3400000-0000-4000-8000-000000000001', 'system', 'reply_draft', 'anthropic', 'm1', 1, 1)$$, '42501', null, 'clients cannot reserve system usage');
reset role;

-- another user cannot settle the owner's pending row (the function checks the principal, RLS aside)
create temp table pend as select id, at from public.ai_usage where status = 'pending' limit 1;
grant select on pend to authenticated;
select pg_temp.act('a3400000-0000-4000-8000-000000000002');
select is(public.ai_usage_settle((select id from pend), (select at from pend), 1, 1, 1, 1), false, 'a rep cannot settle the owner''s pending row');
select is(public.ai_usage_refund((select id from pend), (select at from pend)), false, 'a rep cannot refund the owner''s pending row');
reset role;
select is((select status from public.ai_usage where id = (select id from pend)), 'pending', 'the owner''s row is untouched');

-- expiry (service role): an old pending row stops holding budget
select is(public.ai_usage_expire_pending(), 0::bigint, 'nothing pending is older than an hour yet');

select * from finish();
rollback;
