-- ROLLBACK for 0039_org_state_write_enforcement.sql. Manual, one transaction. NOT applied by any agent.
-- Drops the restrictive org-state policies and the two predicates, and restores the legacy helpers without the valid_until check
-- (the live definitions before 0039). No data is touched.
begin;
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies
            where schemaname = 'public' and policyname in ('org_state_ins', 'org_state_upd', 'org_state_del') loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;
drop function if exists authz.org_writable(uuid, uuid);
drop function if exists authz.org_write_block(uuid);

create or replace function public.member_ws_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.memberships m where m.user_id = auth.uid() and m.is_active
  union
  select s.workspace_id from public.support_sessions s
   where s.admin_id = auth.uid() and s.ended_at is null and now() < s.expires_at and public.is_platform_admin()
$$;
create or replace function public.member_role_ws_ids(variadic roles public.app_role[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.memberships m where m.user_id = auth.uid() and m.is_active and m.role = any(roles)
$$;
create or replace function public.role_ws_ids(variadic roles public.app_role[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.memberships m where m.user_id = auth.uid() and m.is_active and m.role = any(roles)
  union
  select s.workspace_id from public.support_sessions s
   where s.admin_id = auth.uid() and s.ended_at is null and now() < s.expires_at
     and (case s.mode when 'read_write' then 'owner' else 'viewer' end)::public.app_role = any(roles)
     and public.is_platform_admin()
$$;
create or replace function public.owner_tenant_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.tenant_id from public.memberships m where m.user_id = auth.uid() and m.is_active and m.role = 'owner'
$$;
create or replace function public.ws_role(ws uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select m.role from public.memberships m where m.user_id = auth.uid() and m.workspace_id = ws and m.is_active),
    (select (case s.mode when 'read_write' then 'owner' else 'viewer' end)::public.app_role
       from public.support_sessions s
      where s.admin_id = auth.uid() and s.workspace_id = ws and s.ended_at is null and now() < s.expires_at
        and public.is_platform_admin()
      order by s.started_at desc limit 1))
$$;
create or replace function authz.attr(p_ws uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select m.attributes from public.memberships m
                    where m.user_id = (select auth.uid()) and m.workspace_id = p_ws and m.is_active), '{}'::jsonb)
$$;
create or replace function public.my_workspaces()
returns table (workspace_id uuid, workspace_name text, workspace_slug text, region_label text, is_demo boolean, tenant_id uuid,
               tenant_name text, tenant_slug text, branding jsonb, role public.app_role, via_support_session boolean,
               support_session_expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select m.workspace_id, m.role, false as via_ss, null::timestamptz as ss_expires
      from public.memberships m where m.user_id = auth.uid() and m.is_active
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
