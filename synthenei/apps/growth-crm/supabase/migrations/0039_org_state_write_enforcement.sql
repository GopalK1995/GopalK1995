-- 0039 org_state_write_enforcement (AUD-112; SEC-002, SEC-020). NOT applied by the agent that wrote it; the owner applies it.
--
-- The app denies writes for a suspended tenant and for an ended trial (authz engine steps 2 and 3), but PostgREST with a user's JWT
-- went straight to the tables, and legacy helpers ignored memberships.valid_until. Now in SQL:
-- 1. authz.org_write_block(tenant) -> null | 'org_suspended' | 'org_readonly', mirroring src/lib/billing/state.ts orgState():
--      tenants.status <> 'active'                                        -> org_suspended
--      subscription trial with trial_ends_at (or the tenant's) in the past -> org_readonly
--      subscription cancelled with no / past current_period_end           -> org_readonly
--    (past_due grace needs an env setting the database does not have: stays app-only. manual / active / no subscription: writable.)
-- 2. authz.org_writable(workspace, tenant): true for a platform admin (support, bootstrap, unsuspending) and for any row not tied to a
--    tenant; otherwise org_write_block(...) is null.
-- 3. RESTRICTIVE policies (insert / update / delete, role authenticated) "org_state_ins|upd|del" on every RLS table that has a tenant_id or
--    workspace_id, plus tenants (id). Restrictive means ANDed with the existing permissive policies, so no existing policy is
--    rewritten and rollback is just dropping them. SELECT is untouched: a suspended or read-only organisation can still be read, and
--    the owner can still sign in. Excluded on purpose (must stay writable): invoices, tenant_subscriptions, privacy_requests,
--    retention_policies, consent_log (data-subject and billing duties), notification_prefs, notifications, and system logs
--    (ai_audit, ai_usage, sync_runs, agent_runs, lead_events). Service-role code is unaffected (bypasses RLS), e.g. billing webhooks.
-- 4. memberships.valid_until is honoured by the legacy helpers member_ws_ids, member_role_ws_ids, role_ws_ids, owner_tenant_ids,
--    ws_role, authz.attr and my_workspaces (authz.ws_with already did). An expired member gets no access, reads included.
-- Live state when written: every tenant is active, every subscription is 'manual', so applying this changes nothing today.
-- Idempotent. Rollback: supabase/rollback/0039_down.sql. pgTAP: supabase/tests/0039_org_state_write_enforcement.test.sql.
begin;

-- ---------- 1 + 2. Predicates ----------
create or replace function authz.org_write_block(p_tenant uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
           when t.status <> 'active' then 'org_suspended'
           when s.status = 'trial' and coalesce(s.trial_ends_at, t.trial_ends_at) < now() then 'org_readonly'
           when s.status = 'cancelled' and (s.current_period_end is null or s.current_period_end < now()) then 'org_readonly'
         end
    from public.tenants t
    left join public.tenant_subscriptions s on s.tenant_id = t.id
   where t.id = p_tenant
$$;
revoke all on function authz.org_write_block(uuid) from public, anon;
grant execute on function authz.org_write_block(uuid) to authenticated, service_role;

create or replace function authz.org_writable(p_ws uuid, p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin()
      or authz.org_write_block(coalesce(p_tenant, (select w.tenant_id from public.workspaces w where w.id = p_ws))) is null
$$;
revoke all on function authz.org_writable(uuid, uuid) from public, anon;
grant execute on function authz.org_writable(uuid, uuid) to authenticated, service_role;

-- ---------- 3. Restrictive policies ----------
do $$
declare r record; v_args text; v_skip text[] := array[
  'invoices','tenant_subscriptions','privacy_requests','retention_policies','consent_log','notification_prefs','notifications',
  'ai_audit','ai_usage','sync_runs','agent_runs','lead_events'];
begin
  for r in
    select c.relname,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'workspace_id' and not a.attisdropped) as has_ws,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped) as has_tn
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity and c.relname <> all (v_skip)
  loop
    if r.relname = 'tenants' then v_args := 'null::uuid, id';
    elsif r.has_ws or r.has_tn then
      v_args := case when r.has_ws then 'workspace_id' else 'null::uuid' end || ', ' || case when r.has_tn then 'tenant_id' else 'null::uuid' end;
    else continue; end if;
    execute format('drop policy if exists org_state_ins on public.%I', r.relname);
    execute format('drop policy if exists org_state_upd on public.%I', r.relname);
    execute format('drop policy if exists org_state_del on public.%I', r.relname);
    execute format('create policy org_state_ins on public.%I as restrictive for insert to authenticated with check (authz.org_writable(%s))', r.relname, v_args);
    execute format('create policy org_state_upd on public.%I as restrictive for update to authenticated using (authz.org_writable(%s)) with check (authz.org_writable(%s))', r.relname, v_args, v_args);
    execute format('create policy org_state_del on public.%I as restrictive for delete to authenticated using (authz.org_writable(%s))', r.relname, v_args);
  end loop;
end $$;

-- ---------- 4. Membership expiry in the legacy helpers ----------
create or replace function public.member_ws_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.memberships m
   where m.user_id = auth.uid() and m.is_active and (m.valid_until is null or m.valid_until > now())
  union
  select s.workspace_id from public.support_sessions s
   where s.admin_id = auth.uid() and s.ended_at is null and now() < s.expires_at and public.is_platform_admin()
$$;

create or replace function public.member_role_ws_ids(variadic roles public.app_role[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.memberships m
   where m.user_id = auth.uid() and m.is_active and (m.valid_until is null or m.valid_until > now()) and m.role = any(roles)
$$;

create or replace function public.role_ws_ids(variadic roles public.app_role[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.memberships m
   where m.user_id = auth.uid() and m.is_active and (m.valid_until is null or m.valid_until > now()) and m.role = any(roles)
  union
  select s.workspace_id from public.support_sessions s
   where s.admin_id = auth.uid() and s.ended_at is null and now() < s.expires_at
     and (case s.mode when 'read_write' then 'owner' else 'viewer' end)::public.app_role = any(roles)
     and public.is_platform_admin()
$$;

create or replace function public.owner_tenant_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.tenant_id from public.memberships m
   where m.user_id = auth.uid() and m.is_active and (m.valid_until is null or m.valid_until > now()) and m.role = 'owner'
$$;

create or replace function public.ws_role(ws uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select m.role from public.memberships m where m.user_id = auth.uid() and m.workspace_id = ws and m.is_active
        and (m.valid_until is null or m.valid_until > now())),
    (select (case s.mode when 'read_write' then 'owner' else 'viewer' end)::public.app_role
       from public.support_sessions s
      where s.admin_id = auth.uid() and s.workspace_id = ws and s.ended_at is null and now() < s.expires_at
        and public.is_platform_admin()
      order by s.started_at desc limit 1))
$$;

create or replace function authz.attr(p_ws uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select m.attributes from public.memberships m
                    where m.user_id = (select auth.uid()) and m.workspace_id = p_ws and m.is_active
                      and (m.valid_until is null or m.valid_until > now())), '{}'::jsonb)
$$;

create or replace function public.my_workspaces()
returns table (workspace_id uuid, workspace_name text, workspace_slug text, region_label text, is_demo boolean, tenant_id uuid,
               tenant_name text, tenant_slug text, branding jsonb, role public.app_role, via_support_session boolean,
               support_session_expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select m.workspace_id, m.role, false as via_ss, null::timestamptz as ss_expires
      from public.memberships m
     where m.user_id = auth.uid() and m.is_active and (m.valid_until is null or m.valid_until > now())
    union all
    select s.workspace_id, (case s.mode when 'read_write' then 'owner' else 'viewer' end)::public.app_role, true, s.expires_at
      from public.support_sessions s
     where s.admin_id = auth.uid() and s.ended_at is null and now() < s.expires_at and public.is_platform_admin()
  )
  select w.id, w.name, w.slug, w.region_label, w.is_demo, t.id, t.name, t.slug,
         jsonb_build_object('brand_name', t.brand_name, 'brand_logo_url', t.brand_logo_url,
                            'brand_logo_dark_url', t.brand_logo_dark_url, 'brand_favicon_url', t.brand_favicon_url,
                            'brand_primary', t.brand_primary, 'brand_accent', t.brand_accent,
                            'support_email', t.support_email),
         mine.role, mine.via_ss, mine.ss_expires
    from mine join public.workspaces w on w.id = mine.workspace_id join public.tenants t on t.id = w.tenant_id
   where w.archived_at is null and t.status = 'active'
   order by t.name, w.name
$$;

commit;
