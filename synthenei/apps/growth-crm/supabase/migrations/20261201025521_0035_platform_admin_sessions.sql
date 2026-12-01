-- 0035 platform_admin_sessions (AUD-070, SEC-030, SEC-031). NOT applied by the agent that wrote it; the owner applies it.
--
-- Server-side registry for the platform-admin cookie (gcrm_session). The cookie now carries `sid` (session id) and `aiat`
-- (absolute sign-in time). The app registers `sid` at sign-in, checks it on every /admin render and action, and marks it revoked on
-- logout or "sign out everywhere". The absolute 8 h lifetime itself is enforced in middleware from `aiat` and needs no table.
--
-- Safe to apply before or after the app deploy: until applied, the app treats the missing functions as "registry unavailable" and
-- keeps the cookie-only checks (lifetime, idle). Idempotent. All access goes through SECURITY DEFINER functions; clients get no table access.
begin;

create table if not exists public.platform_admin_sessions (
  sid          uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at   timestamptz,
  revoked_by   uuid
);
create index if not exists platform_admin_sessions_user_idx on public.platform_admin_sessions (user_id) where revoked_at is null;
alter table public.platform_admin_sessions enable row level security;
-- No policy on purpose: only the functions below (definer) touch the table.
revoke all on public.platform_admin_sessions from anon, authenticated, public;

-- Register a new session id for the calling, active platform admin. A sid can only be registered once.
create or replace function public.register_admin_session(p_sid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid() and pa.is_active) then
    raise exception 'not a platform admin' using errcode = '42501';
  end if;
  insert into public.platform_admin_sessions (sid, user_id) values (p_sid, auth.uid());
  -- housekeeping: sessions older than 2 days are past any lifetime
  delete from public.platform_admin_sessions where created_at < now() - interval '2 days';
end $$;

-- 'active' | 'revoked' for the caller's own sid. Unknown sid, another user's sid, a revoked sid, an inactive or removed admin: all 'revoked'.
create or replace function public.admin_session_state(p_sid uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_ok boolean;
begin
  if auth.uid() is null then return 'revoked'; end if;
  select (s.revoked_at is null) and exists (select 1 from public.platform_admins pa where pa.user_id = s.user_id and pa.is_active)
    into v_ok
    from public.platform_admin_sessions s
   where s.sid = p_sid and s.user_id = auth.uid();
  if coalesce(v_ok, false) then
    update public.platform_admin_sessions set last_seen_at = now() where sid = p_sid and last_seen_at < now() - interval '1 minute';
    return 'active';
  end if;
  return 'revoked';
end $$;

-- Revoke one of the caller's own sessions (logout).
create or replace function public.revoke_admin_session(p_sid uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  update public.platform_admin_sessions set revoked_at = now(), revoked_by = auth.uid()
   where sid = p_sid and user_id = auth.uid() and revoked_at is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- Revoke every open session of a user: yourself (p_user_id null), or another admin when the caller is a super_admin.
create or replace function public.revoke_admin_sessions(p_user_id uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_target uuid := coalesce(p_user_id, auth.uid()); n int;
begin
  if auth.uid() is null then return 0; end if;
  if v_target <> auth.uid() and not exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid() and pa.is_active and pa.platform_role = 'super_admin') then
    raise exception 'only a super_admin can revoke another admin''s sessions' using errcode = '42501';
  end if;
  update public.platform_admin_sessions set revoked_at = now(), revoked_by = auth.uid()
   where user_id = v_target and revoked_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.register_admin_session(uuid), public.admin_session_state(uuid), public.revoke_admin_session(uuid), public.revoke_admin_sessions(uuid) from public, anon;
grant execute on function public.register_admin_session(uuid), public.admin_session_state(uuid), public.revoke_admin_session(uuid), public.revoke_admin_sessions(uuid) to authenticated;

commit;
