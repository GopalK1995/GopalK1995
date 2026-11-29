-- 0037 invite_apikey_support_rules (AUD-069; SEC-024, SEC-025, SEC-026). NOT applied by the agent that wrote it; the owner applies it.
--
-- 1. Invitations (SEC-024): _add_member_or_invite() no longer attaches an existing confirmed user to a workspace. It ALWAYS writes an
--    invitation and returns one neutral answer ({status: invited, invitation_id}), so an owner cannot learn which addresses are
--    registered on the platform or force-seat (or re-enable) someone. The one exception is the platform bootstrap: a platform admin
--    seating the FIRST owner of a workspace that has no active owner (create_workspace / admin_create_tenant, and invite_member's
--    platform-admin owner branch); that path still attaches directly, and never reactivates a suspended membership.
--    New: accept_invitation(uuid) and my_pending_invitations() let a signed-in existing user accept. A suspended member is never
--    reactivated through an invitation, and accepting never changes the role of an active member (use change role for that).
--    New users are unchanged: handle_new_auth_user() applies their invitation when they confirm their address.
-- 2. API keys (SEC-025): authenticated loses UPDATE on scopes, expires_at and revoked_at (name stays). Create, rotate, revoke and any
--    scope/expiry change go through the server actions with the service role, which re-run checkKeyEscalation. A trigger also makes
--    revoked_at write-once for every role: a revoked key can never be revived.
-- 3. Support sessions (SEC-026): start_support_session() gains p_reason_rw. Inside the function: reason of 20+ characters (clear
--    error instead of the table CHECK), read_write needs a second reason of 10+ characters (stored joined to the first, "reason |
--    read-write: second"), total 500 characters at most. The old 4-argument signature is dropped so no caller can skip the checks.
--    Not done here: notifying the tenant owner (spec 10.5) needs a notification contract; the owner already sees sessions in
--    support_sessions_select. The signed gcrm_support cookie stays a routing hint; the DB session is authoritative.
--
-- App compatibility: the app feature-detects. Before this migration, inviting still works (old function seats existing users; the
-- app answers the same neutral message either way) and start_support_session is called in the old 4-argument shape if p_reason_rw is
-- unknown (PGRST202 / 42883). After it, both use the new contracts. Deploy order: safe before or after the app.
-- Idempotent. Rollback: supabase/rollback/0037_down.sql. pgTAP: supabase/tests/0037_invite_apikey_support_rules.test.sql.
begin;

-- ---------- 1. Invitations ----------
create or replace function public._add_member_or_invite(p_ws uuid, p_email text, p_role public.app_role,
                                                       p_full_name text, p_districts text[], p_role_id uuid default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_inv uuid; v_email text := lower(trim(p_email)); v_direct boolean;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or length(v_email) > 160 then
    raise exception 'invalid email' using errcode = '22023'; end if;
  -- direct seating only for the platform bootstrap of a workspace that has no active owner yet
  v_direct := p_role = 'owner' and public.is_platform_admin()
              and not exists (select 1 from public.memberships m where m.workspace_id = p_ws and m.role = 'owner' and m.is_active);
  if v_direct then
    select u.id into v_user from auth.users u where lower(u.email) = v_email and u.email_confirmed_at is not null;
    if v_user is not null then
      insert into public.profiles (id, full_name, email, last_workspace_id)
      values (v_user, coalesce(nullif(trim(p_full_name), ''), split_part(v_email, '@', 1)), v_email, p_ws)
      on conflict (id) do nothing;
      insert into public.memberships (user_id, workspace_id, role, role_id, invited_by)
      values (v_user, p_ws, p_role, p_role_id, auth.uid())
      on conflict (user_id, workspace_id) do nothing;                    -- never reactivates or re-roles an existing membership
      insert into public.territories (workspace_id, district, rep_id)
      select p_ws, d, v_user from unnest(coalesce(p_districts, '{}')) d
      on conflict (workspace_id, district) do update set rep_id = excluded.rep_id;
      update public.tenants t set primary_owner_id = v_user
       where t.id = (select w.tenant_id from public.workspaces w where w.id = p_ws) and t.primary_owner_id is null;
      return jsonb_build_object('status', 'member_added', 'user_id', v_user);
    end if;
  end if;
  delete from public.invitations where workspace_id = p_ws and lower(email) = v_email and accepted_at is null;
  insert into public.invitations (workspace_id, email, full_name, role, role_id, territory_districts, invited_by)
  values (p_ws, v_email, nullif(trim(p_full_name), ''), p_role, p_role_id, coalesce(p_districts, '{}'),
          (select p.id from public.profiles p where p.id = auth.uid()))
  returning id into v_inv;
  -- the server action calls auth.admin.inviteUserByEmail(email) with the service role (a no-op for an address that already has an account)
  return jsonb_build_object('status', 'invited', 'invitation_id', v_inv);
end $$;
revoke all on function public._add_member_or_invite(uuid, text, public.app_role, text, text[], uuid) from public, anon, authenticated;

-- Pending invitations addressed to the signed-in user's confirmed email.
create or replace function public.my_pending_invitations()
returns table (id uuid, workspace_id uuid, workspace_name text, tenant_name text, role public.app_role, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.workspace_id, w.name, t.name, i.role, i.expires_at
    from public.invitations i
    join public.workspaces w on w.id = i.workspace_id
    join public.tenants t on t.id = w.tenant_id
   where i.accepted_at is null and i.expires_at > now()
     and lower(i.email) = (select lower(u.email) from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null)
$$;
revoke all on function public.my_pending_invitations() from public, anon;
grant execute on function public.my_pending_invitations() to authenticated;

-- Acceptance by an existing user: p_invitation_id null accepts every pending invitation for the caller's email.
-- Returns {accepted, blocked}; blocked counts invitations left pending because the caller is a suspended member there.
create or replace function public.accept_invitation(p_invitation_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text; inv record; v_member public.memberships; v_ok int := 0; v_blocked int := 0;
begin
  if v_uid is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then raise exception 'not allowed' using errcode = '42501'; end if;
  for inv in
    select * from public.invitations i
     where lower(i.email) = v_email and i.accepted_at is null and i.expires_at > now()
       and (p_invitation_id is null or i.id = p_invitation_id)
     for update
  loop
    select * into v_member from public.memberships m where m.user_id = v_uid and m.workspace_id = inv.workspace_id;
    if v_member.user_id is not null and not v_member.is_active then v_blocked := v_blocked + 1; continue; end if;
    insert into public.profiles (id, full_name, email, last_workspace_id)
    values (v_uid, coalesce(inv.full_name, split_part(v_email, '@', 1)), v_email, inv.workspace_id)
    on conflict (id) do nothing;
    if v_member.user_id is null then
      insert into public.memberships (user_id, workspace_id, role, role_id, invited_by)
      values (v_uid, inv.workspace_id, inv.role, inv.role_id, inv.invited_by);
      insert into public.territories (workspace_id, district, rep_id)
      select inv.workspace_id, d, v_uid from unnest(inv.territory_districts) d
      on conflict (workspace_id, district) do update set rep_id = excluded.rep_id;
      if inv.role = 'owner' then
        update public.tenants set primary_owner_id = v_uid where id = inv.tenant_id and primary_owner_id is null;
      end if;
    end if;
    update public.invitations set accepted_at = now() where id = inv.id;
    v_ok := v_ok + 1;
  end loop;
  if p_invitation_id is not null and v_ok = 0 and v_blocked = 0 then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('accepted', v_ok, 'blocked', v_blocked);
end $$;
revoke all on function public.accept_invitation(uuid) from public, anon;
grant execute on function public.accept_invitation(uuid) to authenticated;

-- ---------- 2. API keys ----------
revoke update (scopes, expires_at, revoked_at) on public.api_keys from authenticated;
-- name is the only column a key manager may still edit directly (grant update (name, ...) of 0015 stays for name)

create or replace function private.api_keys_revoke_once() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'a revoked key cannot be revived or changed' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists api_keys_revoke_once on public.api_keys;
create trigger api_keys_revoke_once before update of revoked_at on public.api_keys
  for each row execute function private.api_keys_revoke_once();

-- ---------- 3. Support sessions ----------
drop function if exists public.start_support_session(uuid, text, text, int);
create or replace function public.start_support_session(p_workspace_id uuid, p_reason text, p_mode text default 'read_only',
                                                        p_minutes int default 30, p_reason_rw text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_tenant uuid; v_reason text := trim(coalesce(p_reason, '')); v_rw text := trim(coalesce(p_reason_rw, ''));
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_minutes not in (15, 30, 60) then raise exception 'duration must be 15, 30 or 60 minutes' using errcode = '22023'; end if;
  if p_mode not in ('read_only', 'read_write') then raise exception 'invalid mode' using errcode = '22023'; end if;
  if length(v_reason) < 20 then raise exception 'reason must be at least 20 characters' using errcode = '22023'; end if;
  if p_mode = 'read_write' then
    if length(v_rw) < 10 then raise exception 'read-write needs a second reason of at least 10 characters' using errcode = '22023'; end if;
    v_reason := v_reason || ' | read-write: ' || v_rw;
  end if;
  if length(v_reason) > 500 then raise exception 'reason is too long (500 characters at most)' using errcode = '22023'; end if;
  select w.tenant_id into v_tenant from public.workspaces w where w.id = p_workspace_id;
  if v_tenant is null then raise exception 'unknown workspace' using errcode = '22023'; end if;
  update public.support_sessions set ended_at = now()
   where admin_id = auth.uid() and ended_at is null;                   -- one open session per admin
  insert into public.support_sessions (admin_id, workspace_id, tenant_id, reason, mode, expires_at)
  values (auth.uid(), p_workspace_id, v_tenant, v_reason, p_mode, now() + make_interval(mins => p_minutes))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.start_support_session(uuid, text, text, int, text) from public, anon;
grant execute on function public.start_support_session(uuid, text, text, int, text) to authenticated, service_role;

commit;
