-- pgTAP for 0046_lead_intake_hardening (AUD-151). Branch DB only (NOT run by the author: UNVERIFIED): node scripts/run-pgtap.mjs supabase/tests/0046_lead_intake_hardening.test.sql
-- One transaction, rolled back. Needs 0032 and 0046 applied. The 20-way concurrency claim is covered by ON CONFLICT semantics, not by this
-- single-session test; run scripts/load or two psql sessions to see it under real concurrency.
begin;
select plan(6);

insert into public.tenants (id, slug, name, brand_name, support_email, is_demo, status) values
  ('10000000-0000-4000-8000-000000004601', 'tap46-a', 'Tap46 A', 'Tap46 A', 'a@x.test', true, 'active');
insert into public.workspaces (id, tenant_id, name, slug) values
  ('20000000-0000-4000-8000-000000004601', '10000000-0000-4000-8000-000000004601', 'Tap46 ws', 'tap46-ws');

select ok(not has_function_privilege('anon', 'public.submit_lead(text,text,text,text,text,text,text,text,text,boolean,boolean,boolean,text,jsonb,jsonb,text,text,text,text,text)', 'EXECUTE'), 'anon cannot call submit_lead');
select ok(not has_function_privilege('authenticated', 'public.submit_lead(text,text,text,text,text,text,text,text,text,boolean,boolean,boolean,text,jsonb,jsonb,text,text,text,text,text)', 'EXECUTE'), 'authenticated cannot call submit_lead');
select ok(has_function_privilege('service_role', 'public.submit_lead(text,text,text,text,text,text,text,text,text,boolean,boolean,boolean,text,jsonb,jsonb,text,text,text,text,text)', 'EXECUTE'), 'service_role can call submit_lead');

create temp table ids(n int, id uuid);
insert into ids select g, public.submit_lead('tap46-ws', 'Asha Rao', 'asha46@firm.test', null, 'Rao and Co', 'Other', null, null, null, true) from generate_series(1, 8) g;
select is((select count(distinct id)::int from ids), 1, 'eight submissions of one address give one lead id (the sixth onwards write nothing)');
select is((select count(*)::int from public.leads where workspace_id = '20000000-0000-4000-8000-000000004601'), 1, 'exactly one leads row');
select is((select count(*)::int from public.lead_events where workspace_id = '20000000-0000-4000-8000-000000004601' and event_name = 'form_submit'), 5, 'the per-email limit caps events at 5 and never raises');

select * from finish();
rollback;
