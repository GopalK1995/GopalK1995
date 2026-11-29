-- ROLLBACK for 0036_db_exposure_hardening.sql. Manual, one transaction. NOT applied by any agent.
-- Restores the previous (wider) exposure: any workspace member can join and publish on ws:<id>:* realtime topics, any member can read
-- wa-media, authenticated/anon hold TRUNCATE, TRIGGER, REFERENCES, MAINTAIN again, tenant_branding returns tenant id, support email and
-- the demo flag. No data is touched.
begin;

-- 1. realtime: original member-level policies (as in 0018 / live before 0036)
drop policy if exists realtime_ws_members_select on realtime.messages;
drop policy if exists realtime_ws_members_insert on realtime.messages;
create policy realtime_ws_members_select on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence')
         and realtime.topic() ~ '^ws:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:'
         and (case when realtime.topic() ~ '^ws:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:' then split_part(realtime.topic(), ':', 2)::uuid end) in (select public.member_ws_ids()));
create policy realtime_ws_members_insert on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence')
         and realtime.topic() ~ '^ws:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:'
         and (case when realtime.topic() ~ '^ws:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:' then split_part(realtime.topic(), ':', 2)::uuid end) in (select public.member_ws_ids()));
drop function if exists public.realtime_topic_allowed(text, boolean);

-- 2. wa-media: original member-level read
drop policy if exists wa_media_read on storage.objects;
create policy wa_media_read on storage.objects for select to authenticated
  using (bucket_id = 'wa-media' and ((storage.foldername(name))[2])::uuid in (select public.member_ws_ids()));

-- 3. grants (authenticated only: anon never held table privileges on public)
grant truncate, trigger, references on all tables in schema public to authenticated;
do $$ begin
  if current_setting('server_version_num')::int >= 170000 then execute 'grant maintain on all tables in schema public to authenticated'; end if;
end $$;
alter default privileges for role postgres in schema public grant truncate, trigger, references on tables to authenticated;

-- 4. view
alter view public.v_sync_freshness reset (security_invoker);

-- 5. tenant_branding as in 0007
drop function if exists public.tenant_branding(text, text);
create function public.tenant_branding(p_slug text default null, p_domain text default null)
returns table (tenant_id uuid, slug text, brand_name text, brand_logo_url text, brand_logo_dark_url text, brand_favicon_url text, brand_primary text, brand_accent text, support_email text, is_demo boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.slug, t.brand_name, t.brand_logo_url, t.brand_logo_dark_url, t.brand_favicon_url,
         t.brand_primary, t.brand_accent, t.support_email, t.is_demo
    from public.tenants t
   where t.status = 'active'
     and ((p_slug is not null and t.slug = p_slug) or (p_domain is not null and t.custom_domain = lower(p_domain)))
   limit 1
$$;
revoke all on function public.tenant_branding(text, text) from public;
grant execute on function public.tenant_branding(text, text) to anon, authenticated;
commit;
