-- 0038 seat_limit_enforcement (AUD-095; BE-016). NOT applied by the agent that wrote it; the owner applies it.
--
-- Seat limits were checked only in the app (src/lib/billing/state.ts, settings inviteMember). A second tab, a stale page or a direct
-- RPC call could seat more people than the plan allows, and two concurrent invites could both pass the check.
--
-- Enforced here in the database, on BEFORE triggers instead of by rewriting public._add_member_or_invite (migration 0037 also rewrites
-- that function and is not applied yet; a trigger works with either version and also covers accept_invitation and any direct insert):
--   * memberships  BEFORE INSERT, and BEFORE UPDATE OF is_active when a member is re-activated
--   * invitations  BEFORE INSERT (a pending invitation reserves a seat, so over-inviting fails at invite time, not at accept time)
-- Limit = the lowest of the plan seat limit (overlaid with org_admin_policies.max_seats, as tenant_entitlements does) and
-- tenant_subscriptions.seats; no limit = unlimited. Used = distinct users with an active, non-expired membership in the tenant
-- (the same count the app uses), plus, for invitations, distinct pending invitation emails. Someone who already holds a seat in the
-- tenant never needs another one.
-- Concurrency: the tenant row is locked (SELECT ... FOR UPDATE) for the count, so concurrent adds in one tenant are serialised.
-- Error: SQLSTATE P0402, message 'seat_limit_reached'. The app maps it to the "plan limit reached" message.
-- Deliberately NOT enforced when auth.uid() is null (service role, and the auth.users signup trigger handle_new_auth_user which seats
-- an invited person who confirms their address: a pending invitation already reserved that seat, and failing inside signup would
-- lock the person out). Also skipped while the tenant has no active member yet (platform bootstrap of the first owner).
-- Needs 0023-0036 only (does not depend on 0037). Idempotent. Rollback: supabase/rollback/0038_down.sql.
-- pgTAP: supabase/tests/0038_seat_limit_enforcement.test.sql.
begin;

create or replace function private.tenant_seat_limit(p_tenant uuid) returns int
language sql stable security definer set search_path = '' as $$
  select least(
    coalesce(o.max_seats::numeric, case when jsonb_typeof(p.limits -> 'seats') = 'number' then (p.limits ->> 'seats')::numeric end),
    s.seats::numeric)::int
  from public.tenant_subscriptions s
  join public.plans p on p.id = s.plan_id
  left join public.org_admin_policies o on o.tenant_id = s.tenant_id
  where s.tenant_id = p_tenant
$$;
revoke all on function private.tenant_seat_limit(uuid) from public, anon, authenticated;

create or replace function private.enforce_seat_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tenant uuid; v_limit int; v_used int; v_email text;
begin
  if auth.uid() is null then return new; end if;                       -- service role / signup trigger: see header
  if tg_table_name = 'memberships' then
    if not new.is_active then return new; end if;
    if tg_op = 'UPDATE' and old.is_active then return new; end if;     -- not a (re)activation
  end if;
  select w.tenant_id into v_tenant from public.workspaces w where w.id = new.workspace_id;
  if v_tenant is null then return new; end if;
  v_limit := private.tenant_seat_limit(v_tenant);
  if v_limit is null then return new; end if;
  perform 1 from public.tenants t where t.id = v_tenant for update;    -- serialise concurrent adds in this tenant
  select count(distinct m.user_id)::int into v_used
    from public.memberships m join public.workspaces w on w.id = m.workspace_id
   where w.tenant_id = v_tenant and m.is_active and (m.valid_until is null or m.valid_until > now());
  if v_used = 0 then return new; end if;                               -- bootstrap of the first owner
  if tg_table_name = 'memberships' then
    if exists (select 1 from public.memberships m join public.workspaces w on w.id = m.workspace_id
                where w.tenant_id = v_tenant and m.user_id = new.user_id and m.is_active
                  and (m.valid_until is null or m.valid_until > now())) then
      return new;                                                       -- already holds a seat
    end if;
  else
    v_email := lower(trim(new.email));
    if exists (select 1 from public.memberships m join public.workspaces w on w.id = m.workspace_id
                join public.profiles p on p.id = m.user_id
               where w.tenant_id = v_tenant and m.is_active and lower(p.email) = v_email
                 and (m.valid_until is null or m.valid_until > now())) then
      return new;                                                       -- invitee already seated in this tenant
    end if;
    v_used := v_used + (select count(distinct lower(i.email))::int
                          from public.invitations i join public.workspaces w on w.id = i.workspace_id
                         where w.tenant_id = v_tenant and i.accepted_at is null and i.expires_at > now()
                           and lower(i.email) <> v_email);
  end if;
  if v_used >= v_limit then
    raise exception 'seat_limit_reached' using errcode = 'P0402',
      detail = format('limit %s, used %s', v_limit, v_used), hint = 'Remove a member or raise the plan seat limit.';
  end if;
  return new;
end $$;
revoke all on function private.enforce_seat_limit() from public, anon, authenticated;

drop trigger if exists a20_memberships_seat_limit on public.memberships;
create trigger a20_memberships_seat_limit before insert or update of is_active on public.memberships
  for each row execute function private.enforce_seat_limit();
drop trigger if exists a20_invitations_seat_limit on public.invitations;
create trigger a20_invitations_seat_limit before insert on public.invitations
  for each row execute function private.enforce_seat_limit();

commit;
