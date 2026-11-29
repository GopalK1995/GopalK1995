-- ROLLBACK for 0035_platform_admin_sessions.sql. Manual, one transaction. NOT applied by any agent.
-- Effect: the registry and its records are dropped. The app then treats the functions as missing ("registry unavailable") and keeps
-- the cookie lifetime checks; already-revoked session ids become usable again until their cookie expires (at most 8 h).
begin;
drop function if exists public.revoke_admin_sessions(uuid);
drop function if exists public.revoke_admin_session(uuid);
drop function if exists public.admin_session_state(uuid);
drop function if exists public.register_admin_session(uuid);
drop table if exists public.platform_admin_sessions;
commit;
