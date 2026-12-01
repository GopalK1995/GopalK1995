-- pgTAP for 0038 seat_limit_enforcement and 0039 org_state_write_enforcement (AUD-095, AUD-112).
-- Branch DB only: node scripts/run-pgtap.mjs supabase/tests/0038_0039_seats_and_org_state.test.sql
-- One transaction, rolled back. Needs 0038 and 0039 applied (0037 not required).
begin;
select plan(17);

insert into public.tenants (id, slug, name, brand_name, status) values
  ('10000000-0000-4000-8000-000000003801', 'tap38-a', 'Tap38 A', 'Tap38 A', 'active'),
  ('10000000-0000-4000-8000-000000003802', 'tap38-b', 'Tap38 B', 'Tap38 B', 'active');
insert into public.workspaces (id, tenant_id, name, slug) values
  ('20000000-0000-4000-8000-000000003801', '10000000-0000-4000-8000-000000003801', 'Tap38 ws a', 'tap38-ws-a'),
  ('20000000-0000-4000-8000-000000003802', '10000000-0000-4000-8000-000000003802', 'Tap38 ws b', 'tap38-ws-b');
insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('38000000-0000-4000-8000-000000000001', 'tap38-owner-a@verify.example', now(), 'authenticated', 'authenticated'),
  ('38000000-0000-4000-8000-000000000002', 'tap38-member-a@verify.example', now(), 'authenticated', 'authenticated'),
  ('38000000-0000-4000-8000-000000000003', 'tap38-owner-b@verify.example', now(), 'authenticated', 'authenticated'),
  ('38000000-0000-4000-8000-000000000004', 'tap38-admin@verify.example', now(), 'authenticated', 'authenticated'),
  ('38000000-0000-4000-8000-000000000005', 'tap38-newbie@verify.example', now(), 'authenticated', 'authenticated');
insert into public.profiles (id, full_name, email) select id, 'Tap38 ' || right(id::text, 2), email from auth.users where email like 'tap38-%@verify.example' on conflict (id) do nothing;
-- tenant A: plan seats 2, two seats used. tenant B: manual, no limit.
insert into public.tenant_subscriptions (tenant_id, plan_id, status, seats) values
  ('10000000-0000-4000-8000-000000003801', 'manual', 'manual', 2),
  ('10000000-0000-4000-8000-000000003802', 'manual', 'manual', null)
on conflict (tenant_id) do update set plan_id = excluded.plan_id, status = excluded.status, seats = excluded.seats;
insert into public.memberships (user_id, workspace_id, role, is_active) values
  ('38000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000003801', 'owner', true),
  ('38000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000003801', 'sales_rep', true),
  ('38000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000003802', 'owner', true);
insert into public.platform_admins (user_id, is_active, mfa_required, platform_role) values
  ('38000000-0000-4000-8000-000000000004', true, false, 'super_admin');

create function pg_temp.act(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end $f$;

-- ---------- seats (0038) ----------
select is(private.tenant_seat_limit('10000000-0000-4000-8000-000000003801'), 2, 'seat limit = purchased seats (2)');
select is(private.tenant_seat_limit('10000000-0000-4000-8000-000000003802'), null, 'no limit configured = unlimited');

select pg_temp.act('38000000-0000-4000-8000-000000000001');
select throws_ok($$select public.invite_member('20000000-0000-4000-8000-000000003801', 'tap38-third@verify.example', 'sales_rep')$$,
  'P0402', 'seat_limit_reached', 'owner cannot invite a third person when both seats are used');
select lives_ok($$select public.invite_member('20000000-0000-4000-8000-000000003801', 'tap38-member-a@verify.example', 'sales_rep')$$,
  'inviting someone who already holds a seat in the tenant is allowed');
reset role;
select is((select count(*) from public.invitations where workspace_id = '20000000-0000-4000-8000-000000003801' and lower(email) = 'tap38-third@verify.example'), 0::bigint,
  'the refused invitation left no row');

-- a free seat: deactivating the member frees it; a pending invitation then reserves it
update public.memberships set is_active = false where user_id = '38000000-0000-4000-8000-000000000002';
select pg_temp.act('38000000-0000-4000-8000-000000000001');
select lives_ok($$select public.invite_member('20000000-0000-4000-8000-000000003801', 'tap38-third@verify.example', 'sales_rep')$$,
  'with a free seat the invitation is accepted');
select throws_ok($$select public.invite_member('20000000-0000-4000-8000-000000003801', 'tap38-fourth@verify.example', 'sales_rep')$$,
  'P0402', 'seat_limit_reached', 'the pending invitation reserves the last seat');
reset role;
-- re-activating the old member would be a third seat; the service role (no auth.uid, the signup path) is not blocked by the trigger
select lives_ok($$update public.memberships set is_active = true where user_id = '38000000-0000-4000-8000-000000000002'$$,
  'the service role (no auth.uid) is not blocked by the seat trigger (signup path)');
update public.memberships set is_active = false where user_id = '38000000-0000-4000-8000-000000000002';

-- ---------- org state (0039) ----------
select is(authz.org_write_block('10000000-0000-4000-8000-000000003801'), null, 'active tenant on a manual subscription is writable');
update public.tenants set status = 'suspended' where id = '10000000-0000-4000-8000-000000003801';
select is(authz.org_write_block('10000000-0000-4000-8000-000000003801'), 'org_suspended', 'suspended tenant is reported');
select pg_temp.act('38000000-0000-4000-8000-000000000001');
update public.workspaces set name = 'Tap38 renamed' where id = '20000000-0000-4000-8000-000000003801';
reset role;
select is((select name from public.workspaces where id = '20000000-0000-4000-8000-000000003801'), 'Tap38 ws a',
  'a suspended tenant''s owner cannot write through the table API (restrictive policy)');
select pg_temp.act('38000000-0000-4000-8000-000000000004');
update public.workspaces set name = 'Tap38 admin' where id = '20000000-0000-4000-8000-000000003801';
reset role;
select is((select name from public.workspaces where id = '20000000-0000-4000-8000-000000003801'), 'Tap38 admin',
  'the platform admin is never blocked by suspension');
update public.tenants set status = 'active' where id = '10000000-0000-4000-8000-000000003801';

-- trial ended: read-only
update public.tenant_subscriptions set status = 'trial', trial_ends_at = now() - interval '1 day' where tenant_id = '10000000-0000-4000-8000-000000003801';
select is(authz.org_write_block('10000000-0000-4000-8000-000000003801'), 'org_readonly', 'an ended trial is read-only');
select pg_temp.act('38000000-0000-4000-8000-000000000001');
select is((select count(*) from public.workspaces where id = '20000000-0000-4000-8000-000000003801'), 1::bigint, 'the owner can still read the workspace (and sign in)');
reset role;
update public.tenant_subscriptions set status = 'manual', trial_ends_at = null where tenant_id = '10000000-0000-4000-8000-000000003801';

-- membership expiry
update public.memberships set valid_until = now() - interval '1 hour' where user_id = '38000000-0000-4000-8000-000000000002';
update public.memberships set is_active = true where user_id = '38000000-0000-4000-8000-000000000002';
select pg_temp.act('38000000-0000-4000-8000-000000000002');
select is((select count(*) from public.member_ws_ids()), 0::bigint, 'an expired membership gives no workspace through member_ws_ids');
select is((select count(*) from public.my_workspaces()), 0::bigint, 'an expired membership is not offered by my_workspaces');
reset role;
select is((select count(*) from pg_policies where schemaname = 'public' and policyname = 'org_state_upd' and tablename = 'leads'), 1::bigint,
  'leads carries the restrictive org-state update policy');

select * from finish();
rollback;
