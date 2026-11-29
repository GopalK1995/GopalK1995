-- ROLLBACK for 0037_invite_apikey_support_rules.sql. Manual, one transaction. NOT applied by any agent.
-- Restores the previous contracts: invitations seat an existing confirmed user at once (SEC-024 reopens), key managers may edit
-- scopes / expiry / revocation directly again (SEC-025), start_support_session has its 4-argument form with no reason or second-reason
-- check beyond the table CHECK (SEC-026). Pending invitations created while 0037 was live stay as rows; they are applied by
-- handle_new_auth_user for new users or can be deleted by the owner. No other data is touched.
begin;

-- 3. support sessions: 0019 shape
drop function if exists public.start_support_session(uuid, text, text, int, text);
create or replace function public.start_support_session(p_workspace_id uuid, p_reason text, p_mode text default 'read_only',
                                                        p_minutes int default 30)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_tenant uuid;
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_minutes not in (15, 30, 60) then raise exception 'duration must be 15, 30 or 60 minutes' using errcode = '22023'; end if;
  if p_mode not in ('read_only', 'read_write') then raise exception 'invalid mode' using errcode = '22023'; end if;
  select w.tenant_id into v_tenant from public.workspaces w where w.id = p_workspace_id;
  if v_tenant is null then raise exception 'unknown workspace' using errcode = '22023'; end if;
  update public.support_sessions set ended_at = now()
   where admin_id = auth.uid() and ended_at is null;                   -- one open session per admin
  insert into public.support_sessions (admin_id, workspace_id, tenant_id, reason, mode, expires_at)
  values (auth.uid(), p_workspace_id, v_tenant, trim(p_reason), p_mode, now() + make_interval(mins => p_minutes))
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.start_support_session(uuid, text, text, int) to authenticated;

-- 2. api keys: 0015 grants, no write-once trigger
drop trigger if exists api_keys_revoke_once on public.api_keys;
drop function if exists private.api_keys_revoke_once();
grant update (name, scopes, expires_at, revoked_at) on public.api_keys to authenticated;

-- 1. invitations: 0019 behaviour
drop function if exists public.accept_invitation(uuid);
drop function if exists public.my_pending_invitations();
create or replace function public._add_member_or_invite(p_ws uuid, p_email text, p_role public.app_role,
                                                       p_full_name text, p_districts text[], p_role_id uuid default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_inv uuid; v_email text := lower(trim(p_email));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or length(v_email) > 160 then
    raise exception 'invalid email' using errcode = '22023'; end if;
  select u.id into v_user from auth.users u where lower(u.email) = v_email and u.email_confirmed_at is not null;
  if v_user is not null then
    insert into public.profiles (id, full_name, email, last_workspace_id)
    values (v_user, coalesce(nullif(trim(p_full_name), ''), split_part(v_email, '@', 1)), v_email, p_ws)
    on conflict (id) do nothing;
    insert into public.memberships (user_id, workspace_id, role, role_id, invited_by)
    values (v_user, p_ws, p_role, p_role_id, auth.uid())
    on conflict (user_id, workspace_id) do update set role = excluded.role, role_id = excluded.role_id, is_active = true;
    insert into public.territories (workspace_id, district, rep_id)
    select p_ws, d, v_user from unnest(coalesce(p_districts, '{}')) d
    on conflict (workspace_id, district) do update set rep_id = excluded.rep_id;
    if p_role = 'owner' then
      update public.tenants t set primary_owner_id = v_user
       where t.id = (select w.tenant_id from public.workspaces w where w.id = p_ws) and t.primary_owner_id is null;
    end if;
    return jsonb_build_object('status', 'member_added', 'user_id', v_user);
  end if;
  delete from public.invitations where workspace_id = p_ws and lower(email) = v_email and accepted_at is null;
  insert into public.invitations (workspace_id, email, full_name, role, role_id, territory_districts, invited_by)
  values (p_ws, v_email, nullif(trim(p_full_name), ''), p_role, p_role_id, coalesce(p_districts, '{}'),
          (select p.id from public.profiles p where p.id = auth.uid()))
  returning id into v_inv;
  return jsonb_build_object('status', 'invited', 'invitation_id', v_inv);
end $$;
revoke all on function public._add_member_or_invite(uuid, text, public.app_role, text, text[], uuid) from public, anon, authenticated;

commit;
