-- pgTAP for 0045_masked_views_minimise (AUD-085). Branch DB only (NOT run by the author: UNVERIFIED): node scripts/run-pgtap.mjs supabase/tests/0045_masked_views_minimise.test.sql
-- One transaction, rolled back. Needs 0045 applied.
begin;
select plan(8);

insert into public.tenants (id, slug, name, brand_name, support_email, is_demo, status) values
  ('10000000-0000-4000-8000-000000004501', 'tap42-a', 'Tap42 A', 'Tap42 A', 'a@x.test', true, 'active'),
  ('10000000-0000-4000-8000-000000004502', 'tap42-b', 'Tap42 B', 'Tap42 B', 'b@x.test', true, 'active');
insert into public.workspaces (id, tenant_id, name, slug) values
  ('20000000-0000-4000-8000-000000004501', '10000000-0000-4000-8000-000000004501', 'Tap42 ws a', 'tap42-ws-a'),
  ('20000000-0000-4000-8000-000000004502', '10000000-0000-4000-8000-000000004502', 'Tap42 ws b', 'tap42-ws-b');
insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('42000000-0000-4000-8000-000000000001', 'tap42-viewer-a@verify.example', now(), 'authenticated', 'authenticated');
insert into public.profiles (id, full_name, email) select id, 'Tap42 V', email from auth.users where email like 'tap42-%@verify.example' on conflict (id) do nothing;
insert into public.memberships (user_id, workspace_id, role) values
  ('42000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000004501', 'viewer');
insert into public.leads (id, workspace_id, full_name, email, phone, role_title, firm_name, city) values
  ('43000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000004501', 'Dr Asha Verma', 'asha@firm.test', '+919876500001', 'Partner', 'Verma and Co', 'Chennai'),
  ('43000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000004502', 'Other Tenant', 'o@firm.test', '+919876500002', 'Partner', 'Other Co', 'Madurai');

select ok(not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'v_leads_masked' and column_name in ('firm_name', 'role_title', 'email', 'phone', 'full_name')), 'v_leads_masked exposes no firm, role or raw contact columns');
select ok(not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'v_contacts_masked' and column_name in ('role_title', 'email', 'phone', 'full_name')), 'v_contacts_masked exposes no role or raw contact columns');
select ok(not has_table_privilege('anon', 'public.v_leads_masked', 'SELECT') and not has_table_privilege('anon', 'public.v_contacts_masked', 'SELECT'), 'anon cannot read the masked views');
select ok(not has_table_privilege('authenticated', 'public.v_leads_masked', 'UPDATE') and not has_table_privilege('authenticated', 'public.v_contacts_masked', 'DELETE'), 'the masked views are read-only for authenticated');

create function pg_temp.act(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end $f$;
select pg_temp.act('42000000-0000-4000-8000-000000000001');
select is((select count(*) from public.v_leads_masked where workspace_id = '20000000-0000-4000-8000-000000004501'), 1::bigint, 'a viewer reads the masked lead of their own workspace');
select is((select count(*) from public.v_leads_masked where workspace_id = '20000000-0000-4000-8000-000000004502'), 0::bigint, 'and never a lead of another workspace');
select is((select display_name from public.v_leads_masked where id = '43000000-0000-4000-8000-000000000001'), 'Asha V.', 'name is first name plus initial');
select is((select phone_masked from public.v_leads_masked where id = '43000000-0000-4000-8000-000000000001'), '••••••0001', 'phone shows the last four digits only');
reset role;

select * from finish();
rollback;
