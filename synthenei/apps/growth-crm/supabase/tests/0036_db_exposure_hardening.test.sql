-- pgTAP for 0036_db_exposure_hardening (AUD-084). Branch DB only: node scripts/run-pgtap.mjs supabase/tests/0036_db_exposure_hardening.test.sql
-- One transaction, rolled back. Needs 0036 applied.
begin;
select plan(30);

insert into public.tenants (id, slug, name, brand_name, support_email, is_demo, status) values
  ('10000000-0000-4000-8000-000000003601', 'tap36-a', 'Tap36 A', 'Tap36 A Brand', 'support-a@x.test', true, 'active'),
  ('10000000-0000-4000-8000-000000003602', 'tap36-b', 'Tap36 B', 'Tap36 B Brand', 'support-b@x.test', false, 'active');
insert into public.workspaces (id, tenant_id, name, slug) values
  ('20000000-0000-4000-8000-000000003601', '10000000-0000-4000-8000-000000003601', 'Tap36 ws a', 'tap36-ws-a'),
  ('20000000-0000-4000-8000-000000003602', '10000000-0000-4000-8000-000000003602', 'Tap36 ws b', 'tap36-ws-b');
insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('36000000-0000-4000-8000-000000000001', 'tap36-owner-a@verify.example', now(), 'authenticated', 'authenticated'),
  ('36000000-0000-4000-8000-000000000002', 'tap36-viewer-a@verify.example', now(), 'authenticated', 'authenticated'),
  ('36000000-0000-4000-8000-000000000003', 'tap36-owner-b@verify.example', now(), 'authenticated', 'authenticated');
insert into public.profiles (id, full_name, email) select id, 'Tap36 ' || right(id::text, 2), email from auth.users where email like 'tap36-%@verify.example' on conflict (id) do nothing;
insert into public.memberships (user_id, workspace_id, role) values
  ('36000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000003601', 'owner'),
  ('36000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000003601', 'viewer'),
  ('36000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000003602', 'owner');

create function pg_temp.act(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end $f$;

-- ---------- realtime topic authorisation (SEC-019) ----------
select pg_temp.act('36000000-0000-4000-8000-000000000001');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:conversations', false), true, 'owner joins tbl:conversations');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003602:tbl:leads', false), false, 'owner of A cannot join a topic of workspace B');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:leads', true), false, 'nobody publishes on a table topic (server-sent only)');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:presence', true), true, 'members publish presence on the workspace presence topic');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:rec:lead:abc', true), true, 'members with leads.read publish editing on a lead record topic');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:board:p1', true), false, 'board topics are read-only for clients');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:unknown_table', false), false, 'unknown tables are denied');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:weird:x', false), false, 'unknown topic kinds are denied');
select is(public.realtime_topic_allowed('not-a-topic', false), false, 'malformed topics are denied');
reset role;
select pg_temp.act('36000000-0000-4000-8000-000000000002');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:conversations', false), false, 'viewer (no inbox.read) cannot join tbl:conversations');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:messages', false), false, 'viewer cannot join tbl:messages');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:presence', false), true, 'viewer still sees workspace presence');
select is(public.realtime_topic_allowed('ws:20000000-0000-4000-8000-000000003601:tbl:leads', true), false, 'viewer cannot publish on tbl:leads');
reset role;
select ok(exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'realtime_ws_members_insert' and with_check like '%realtime_topic_allowed%'), 'the realtime INSERT policy uses realtime_topic_allowed');
select ok(exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'realtime_ws_members_select' and qual like '%realtime_topic_allowed%'), 'the realtime SELECT policy uses realtime_topic_allowed');
select ok(not has_function_privilege('anon', 'public.realtime_topic_allowed(text,boolean)', 'execute'), 'anon cannot call the topic check');

-- ---------- WhatsApp media bucket (SEC-018) ----------
insert into storage.buckets (id, name, public) values ('wa-media', 'wa-media', false) on conflict (id) do nothing;
insert into storage.objects (bucket_id, name) values
  ('wa-media', 'tenant/20000000-0000-4000-8000-000000003601/conv1/pic.png'),
  ('wa-media', 'tenant/20000000-0000-4000-8000-000000003602/conv1/pic.png'),
  ('wa-media', 'tenant/not-a-uuid/conv1/pic.png');
select pg_temp.act('36000000-0000-4000-8000-000000000001');
select is((select count(*) from storage.objects where bucket_id = 'wa-media'), 1::bigint, 'owner of A (inbox.read + pii.read) sees only workspace A media, and a non-uuid path raises no error');
reset role;
select pg_temp.act('36000000-0000-4000-8000-000000000002');
select is((select count(*) from storage.objects where bucket_id = 'wa-media'), 0::bigint, 'viewer (no inbox.read) cannot list or fetch wa-media');
reset role;

-- ---------- excess privileges (SEC-021) ----------
select is((select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee in ('authenticated', 'anon') and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')), 0::bigint, 'authenticated and anon hold no TRUNCATE, TRIGGER or REFERENCES on any public relation');
select ok(not has_table_privilege('authenticated', 'public.leads', 'TRUNCATE'), 'authenticated cannot TRUNCATE leads');
select ok(has_table_privilege('authenticated', 'public.leads', 'SELECT') and has_table_privilege('service_role', 'public.leads', 'TRUNCATE'), 'normal access and service_role are untouched');

-- ---------- views (SEC-022) ----------
select is((select reloptions::text from pg_class where oid = 'public.v_sync_freshness'::regclass) like '%security_invoker=true%', true, 'v_sync_freshness is security_invoker');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v'
            and c.relname in ('v_leads_masked','v_contacts_masked','v_messages_masked','v_conversations_masked','v_campaign_perf','v_campaign_reach_profile','v_funnel_daily','v_pipeline_summary','v_rep_scorecard','v_backup_latest')
            and has_table_privilege('anon', c.oid, 'SELECT')), 0::bigint, 'no remaining definer view is readable by anon');
-- isolation: owner of A never sees workspace B rows in any kept definer view, a viewer sees no masked PII views
select pg_temp.act('36000000-0000-4000-8000-000000000001');
select is((select count(*) from public.v_leads_masked where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_contacts_masked where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_messages_masked where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_conversations_masked where workspace_id = '20000000-0000-4000-8000-000000003602'), 0::bigint, 'masked views: no rows of another workspace');
select is((select count(*) from public.v_campaign_perf where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_campaign_reach_profile where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_funnel_daily where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_pipeline_summary where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_rep_scorecard where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_sync_freshness where workspace_id = '20000000-0000-4000-8000-000000003602')
        + (select count(*) from public.v_backup_latest where workspace_id = '20000000-0000-4000-8000-000000003602'), 0::bigint, 'analytics and ops views: no rows of another workspace');
reset role;
select pg_temp.act('36000000-0000-4000-8000-000000000002');
select is((select count(*) from public.v_messages_masked) + (select count(*) from public.v_conversations_masked), 0::bigint, 'viewer sees no message or conversation rows through the masked views');
reset role;

-- ---------- tenant_branding (SEC-050) ----------
set local role anon;
select is((select count(*) from public.tenant_branding('tap36-a', null)), 1::bigint, 'anon still resolves a slug');
select is((select brand_name from public.tenant_branding('tap36-a', null)), 'Tap36 A Brand', 'and gets the brand name');
reset role;
select is(pg_get_function_result('public.tenant_branding(text,text)'::regprocedure) ~ '(tenant_id|support_email|is_demo)', false, 'the result has no tenant_id, support_email or is_demo column');
select is((select count(*) from public.tenant_branding(null, null)), 0::bigint, 'no slug and no domain returns nothing');

select * from finish();
rollback;
