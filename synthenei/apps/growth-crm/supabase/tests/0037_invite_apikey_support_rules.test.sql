-- pgTAP for 0037_invite_apikey_support_rules (AUD-069). Branch DB only: node scripts/run-pgtap.mjs supabase/tests/0037_invite_apikey_support_rules.test.sql
-- One transaction, rolled back. Needs 0037 applied.
begin;
select plan(32);

insert into public.tenants (id, slug, name, brand_name, status) values
  ('10000000-0000-4000-8000-000000003701', 'tap37-a', 'Tap37 A', 'Tap37 A', 'active'),
  ('10000000-0000-4000-8000-000000003702', 'tap37-b', 'Tap37 B', 'Tap37 B', 'active');
insert into public.workspaces (id, tenant_id, name, slug) values
  ('20000000-0000-4000-8000-000000003701', '10000000-0000-4000-8000-000000003701', 'Tap37 ws a', 'tap37-ws-a'),
  ('20000000-0000-4000-8000-000000003702', '10000000-0000-4000-8000-000000003702', 'Tap37 ws b', 'tap37-ws-b');
insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('37000000-0000-4000-8000-000000000001', 'tap37-owner-a@verify.example', now(), 'authenticated', 'authenticated'),
  ('37000000-0000-4000-8000-000000000002', 'tap37-owner-b@verify.example', now(), 'authenticated', 'authenticated'),   -- exists, other tenant
  ('37000000-0000-4000-8000-000000000003', 'tap37-suspended@verify.example', now(), 'authenticated', 'authenticated'), -- suspended in A
  ('37000000-0000-4000-8000-000000000004', 'tap37-admin@verify.example', now(), 'authenticated', 'authenticated'),     -- platform admin
  ('37000000-0000-4000-8000-000000000005', 'tap37-plain@verify.example', now(), 'authenticated', 'authenticated');     -- no invitation
insert into public.profiles (id, full_name, email) select id, 'Tap37 ' || right(id::text, 2), email from auth.users where email like 'tap37-%@verify.example' on conflict (id) do nothing;
insert into public.memberships (user_id, workspace_id, role, is_active) values
  ('37000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000003701', 'owner', true),
  ('37000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000003702', 'owner', true),
  ('37000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000003701', 'viewer', false);
insert into public.platform_admins (user_id, is_active, mfa_required, platform_role) values
  ('37000000-0000-4000-8000-000000000004', true, false, 'super_admin');

create function pg_temp.act(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end $f$;

-- ---------- invitations (SEC-024) ----------
select pg_temp.act('37000000-0000-4000-8000-000000000001');
select is((public.invite_member('20000000-0000-4000-8000-000000003701', 'tap37-owner-b@verify.example', 'sales_rep') ->> 'status'), 'invited',
  'inviting an address that has an account on another tenant creates an invitation, not a membership');
select is((public.invite_member('20000000-0000-4000-8000-000000003701', 'tap37-new@verify.example', 'sales_rep') ->> 'status'), 'invited',
  'inviting an unknown address gives the same status');
select is((select (public.invite_member('20000000-0000-4000-8000-000000003701', 'tap37-owner-b@verify.example', 'sales_rep') ? 'user_id')), false,
  'the answer carries no user id for an existing account');
reset role;
select is((select count(*) from public.memberships where user_id = '37000000-0000-4000-8000-000000000002' and workspace_id = '20000000-0000-4000-8000-000000003701'), 0::bigint,
  'the existing user from another tenant is not seated until they accept');
select is((select count(*) from public.invitations where workspace_id = '20000000-0000-4000-8000-000000003701' and lower(email) = 'tap37-owner-b@verify.example' and accepted_at is null), 1::bigint,
  'one pending invitation exists for them (re-inviting replaces, never duplicates)');

-- suspended member is not re-enabled by an invite or by accepting it
select pg_temp.act('37000000-0000-4000-8000-000000000001');
select lives_ok($$select public.invite_member('20000000-0000-4000-8000-000000003701', 'tap37-suspended@verify.example', 'owner')$$, 'owner can invite a suspended member (neutral answer)');
reset role;
select is((select is_active from public.memberships where user_id = '37000000-0000-4000-8000-000000000003' and workspace_id = '20000000-0000-4000-8000-000000003701'), false, 'the suspended member is still suspended after the invite');
select pg_temp.act('37000000-0000-4000-8000-000000000003');
select is((public.accept_invitation() ->> 'blocked')::int, 1, 'accepting reports the invitation as blocked for a suspended member');
reset role;
select is((select is_active from public.memberships where user_id = '37000000-0000-4000-8000-000000000003' and workspace_id = '20000000-0000-4000-8000-000000003701'), false, 'and the membership stays suspended');
select is((select role::text from public.memberships where user_id = '37000000-0000-4000-8000-000000000003' and workspace_id = '20000000-0000-4000-8000-000000003701'), 'viewer', 'with its old role');

-- acceptance by the invited existing user
select pg_temp.act('37000000-0000-4000-8000-000000000002');
select is((select count(*) from public.my_pending_invitations()), 1::bigint, 'the invited user sees their pending invitation');
select is((public.accept_invitation() ->> 'accepted')::int, 1, 'and accepts it');
reset role;
select is((select role::text from public.memberships where user_id = '37000000-0000-4000-8000-000000000002' and workspace_id = '20000000-0000-4000-8000-000000003701'), 'sales_rep', 'the membership carries the invited role');
select pg_temp.act('37000000-0000-4000-8000-000000000005');
select is((select count(*) from public.my_pending_invitations()), 0::bigint, 'another user sees no pending invitations');
select throws_ok($$select public.accept_invitation('00000000-0000-4000-8000-000000000000')$$, 'P0002', null, 'accepting an invitation that is not theirs fails with not found');
reset role;
select ok(not has_function_privilege('anon', 'public.accept_invitation(uuid)', 'execute') and has_function_privilege('authenticated', 'public.accept_invitation(uuid)', 'execute'), 'accept_invitation is for signed-in users only');
select ok(not has_function_privilege('authenticated', 'public._add_member_or_invite(uuid, text, public.app_role, text, text[], uuid)', 'execute'), 'the internal helper stays closed to clients');

-- platform bootstrap still seats the first owner of an owner-less workspace
insert into public.workspaces (id, tenant_id, name, slug) values ('20000000-0000-4000-8000-000000003703', '10000000-0000-4000-8000-000000003701', 'Tap37 empty', 'tap37-ws-empty');
select pg_temp.act('37000000-0000-4000-8000-000000000004');
select is((public.invite_member('20000000-0000-4000-8000-000000003703', 'tap37-plain@verify.example', 'owner') ->> 'status'), 'member_added', 'a platform admin seats the first owner of an owner-less workspace directly');
reset role;

-- ---------- api keys (SEC-025) ----------
insert into public.api_keys (id, tenant_id, workspace_id, name, prefix, key_hash, scopes, revoked_at) values
  ('37100000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000003701', '20000000-0000-4000-8000-000000003701', 'Tap37 live', 'tap37_live_a', 'hash', '{leads.read}', null),
  ('37100000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000003701', '20000000-0000-4000-8000-000000003701', 'Tap37 revoked', 'tap37_live_b', 'hash', '{leads.read}', now());
select ok(not has_column_privilege('authenticated', 'public.api_keys', 'scopes', 'update'), 'clients cannot update api_keys.scopes');
select ok(not has_column_privilege('authenticated', 'public.api_keys', 'expires_at', 'update'), 'clients cannot update api_keys.expires_at');
select ok(not has_column_privilege('authenticated', 'public.api_keys', 'revoked_at', 'update'), 'clients cannot update api_keys.revoked_at');
select ok(has_column_privilege('authenticated', 'public.api_keys', 'name', 'update'), 'renaming a key is still allowed');
select pg_temp.act('37000000-0000-4000-8000-000000000001');
select throws_ok($$update public.api_keys set scopes = '{leads.write,billing.manage}' where id = '37100000-0000-4000-8000-000000000001'$$, '42501', null, 'a direct scopes update fails');
select throws_ok($$update public.api_keys set revoked_at = null where id = '37100000-0000-4000-8000-000000000002'$$, '42501', null, 'a direct un-revoke fails at the grant');
reset role;
select throws_ok($$update public.api_keys set revoked_at = null where id = '37100000-0000-4000-8000-000000000002'$$, '23514', null, 'even the server (service role) cannot revive a revoked key');
select lives_ok($$update public.api_keys set revoked_at = now() where id = '37100000-0000-4000-8000-000000000001'$$, 'the server can still revoke a live key');

-- ---------- support sessions (SEC-026) ----------
select pg_temp.act('37000000-0000-4000-8000-000000000004');
select throws_ok($$select public.start_support_session('20000000-0000-4000-8000-000000003701', 'too short', 'read_only', 30)$$, '22023', null, 'a reason under 20 characters is rejected inside the function');
select throws_ok($$select public.start_support_session('20000000-0000-4000-8000-000000003701', 'Ticket 142: CSV import is failing', 'read_write', 30)$$, '22023', null, 'read_write without a second reason is rejected');
select throws_ok($$select public.start_support_session('20000000-0000-4000-8000-000000003701', 'Ticket 142: CSV import is failing', 'read_write', 30, 'short')$$, '22023', null, 'read_write with a second reason under 10 characters is rejected');
select lives_ok($$select public.start_support_session('20000000-0000-4000-8000-000000003701', 'Ticket 142: CSV import is failing', 'read_write', 30, 'fix stuck import job 88')$$, 'read_write with both reasons opens a session');
select is((select reason from public.support_sessions where admin_id = '37000000-0000-4000-8000-000000000004' and ended_at is null), 'Ticket 142: CSV import is failing | read-write: fix stuck import job 88', 'both reasons are stored together');
reset role;
select pg_temp.act('37000000-0000-4000-8000-000000000001');
select throws_ok($$select public.start_support_session('20000000-0000-4000-8000-000000003701', 'Ticket 142: CSV import is failing', 'read_only', 30)$$, '42501', null, 'a non platform admin still cannot start a session');
reset role;

select * from finish();
rollback;
