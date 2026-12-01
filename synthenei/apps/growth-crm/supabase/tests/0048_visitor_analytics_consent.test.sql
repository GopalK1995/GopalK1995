-- pgTAP for 0048_visitor_analytics_consent (AUD-117). Branch DB only (NOT run by the author: UNVERIFIED): node scripts/run-pgtap.mjs supabase/tests/0048_visitor_analytics_consent.test.sql
-- One transaction, rolled back. Needs 0032, 0046 and 0048 applied.
begin;
select plan(9);

insert into public.tenants (id, slug, name, brand_name, support_email, is_demo, status) values
  ('10000000-0000-4000-8000-000000004801', 'tap48-a', 'Tap48 A', 'Tap48 A', 'a@x.test', true, 'active');
insert into public.workspaces (id, tenant_id, name, slug) values
  ('20000000-0000-4000-8000-000000004801', '10000000-0000-4000-8000-000000004801', 'Tap48 ws', 'tap48-ws');

select throws_ok($$select public.track_event('tap48-ws', 'visitor-0001', 'page_view')$$, '42501', 'analytics consent required', 'track_event without a grant is rejected');
select is((select count(*)::int from public.lead_events where anon_id = 'visitor-0001'), 0, 'nothing stored without a grant');
select ok(not has_function_privilege('anon', 'public.record_visitor_consent(text,text,boolean,text,text,text)', 'EXECUTE'), 'anon cannot record a grant');

select public.record_visitor_consent('tap48-ws', 'visitor-0001', true, 'v1', null, 'desktop');
select lives_ok($$select public.track_event('tap48-ws', 'visitor-0001', 'page_view', '/')$$, 'track_event works after the grant');
select is((select count(*)::int from public.consent_log where purpose = 'analytics_cookies' and action = 'granted' and lead_id is null), 1, 'the grant is recorded in consent_log');

-- a visitor without a grant: submit_lead stores the form_submit without the anon_id
select public.submit_lead('tap48-ws', 'Asha Rao', 'asha48@firm.test', null, 'Rao and Co', 'Other', null, null, null, true, false, false, 'v1', '{}', '{}', 'visitor-0002');
select is((select count(*)::int from public.lead_events where workspace_id = '20000000-0000-4000-8000-000000004801' and anon_id = 'visitor-0002'), 0, 'an unconsented anon_id is not stored by submit_lead');

-- a visitor with a grant: earlier anonymous events are linked to the lead
select public.submit_lead('tap48-ws', 'Ravi K', 'ravi48@firm.test', null, 'Ravi and Co', 'Other', null, null, null, true, false, false, 'v1', '{}', '{}', 'visitor-0001');
select is((select count(*)::int from public.lead_events e join public.leads l on l.id = e.lead_id where e.anon_id = 'visitor-0001' and l.email = 'ravi48@firm.test'), 2, 'consented events (page_view and form_submit) are linked');

-- withdrawal removes unlinked events and strips the id from linked ones
select public.record_visitor_consent('tap48-ws', 'visitor-0001', false);
select is((select count(*)::int from public.lead_events where anon_id = 'visitor-0001'), 0, 'withdrawal strips the anon_id everywhere');

select * from finish();
rollback;
