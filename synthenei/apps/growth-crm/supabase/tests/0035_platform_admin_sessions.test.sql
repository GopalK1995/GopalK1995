-- pgTAP for 0035_platform_admin_sessions (AUD-070). Branch DB only: node scripts/run-pgtap.mjs supabase/tests/0035_platform_admin_sessions.test.sql
-- One transaction, rolled back.
begin;
select plan(14);

insert into auth.users (id, email) values
  ('90000000-0000-4000-8000-000000003501', 'tap35-super@x.test'),
  ('90000000-0000-4000-8000-000000003502', 'tap35-read@x.test'),
  ('90000000-0000-4000-8000-000000003503', 'tap35-none@x.test');
insert into public.platform_admins (user_id, is_active, mfa_required, platform_role) values
  ('90000000-0000-4000-8000-000000003501', true, false, 'super_admin'),
  ('90000000-0000-4000-8000-000000003502', true, false, 'readonly');

select ok(not has_table_privilege('authenticated', 'public.platform_admin_sessions', 'select'), 'clients have no table access');
select ok(has_function_privilege('authenticated', 'public.admin_session_state(uuid)', 'execute') and not has_function_privilege('anon', 'public.admin_session_state(uuid)', 'execute'), 'authenticated may call, anon may not');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-8000-000000003501","role":"authenticated"}', true);
select lives_ok($$select public.register_admin_session('91000000-0000-4000-8000-000000000001')$$, 'an active admin registers a sid');
select is(public.admin_session_state('91000000-0000-4000-8000-000000000001'), 'active', 'registered sid is active');
select throws_ok($$select public.register_admin_session('91000000-0000-4000-8000-000000000001')$$, '23505', null, 'a sid cannot be registered twice');
select is(public.admin_session_state('91000000-0000-4000-8000-0000000000ff'), 'revoked', 'unknown sid is revoked');

-- another user cannot see or kill it
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-8000-000000003502","role":"authenticated"}', true);
select is(public.admin_session_state('91000000-0000-4000-8000-000000000001'), 'revoked', 'another admin gets revoked for a sid that is not theirs');
select is(public.revoke_admin_session('91000000-0000-4000-8000-000000000001'), false, 'and cannot revoke it');
select throws_ok($$select public.revoke_admin_sessions('90000000-0000-4000-8000-000000003501')$$, '42501', null, 'a non-super_admin cannot revoke another admin');

-- a non-admin cannot register
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-8000-000000003503","role":"authenticated"}', true);
select throws_ok($$select public.register_admin_session('91000000-0000-4000-8000-000000000009')$$, '42501', null, 'a non-admin cannot register a session');

-- super_admin revokes
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-8000-000000003501","role":"authenticated"}', true);
select is(public.revoke_admin_sessions(null), 1, 'sign out everywhere revokes the open session');
select is(public.admin_session_state('91000000-0000-4000-8000-000000000001'), 'revoked', 'the revoked sid is refused');

-- deactivated admin: even a never-revoked sid is refused (register a second sid first, then deactivate)
select lives_ok($$select public.register_admin_session('91000000-0000-4000-8000-000000000002')$$, 'register a second sid');
reset role;
update public.platform_admins set is_active = false where user_id = '90000000-0000-4000-8000-000000003501';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-8000-000000003501","role":"authenticated"}', true);
select is(public.admin_session_state('91000000-0000-4000-8000-000000000002'), 'revoked', 'a deactivated admin is refused');

select * from finish();
rollback;
