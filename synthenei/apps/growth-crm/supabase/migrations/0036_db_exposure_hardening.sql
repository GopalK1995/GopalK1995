-- 0036 db_exposure_hardening (AUD-084; SEC-018, SEC-019, SEC-021, SEC-022, SEC-050, SEC-051). NOT applied by the agent that wrote it; the owner applies it.
--
-- 1. Realtime (SEC-019): topics are authorised per table / record kind with the SAME permission the table's RLS uses, and clients may
--    only publish (broadcast "editing" + presence) on record topics and the workspace presence topic. Row-change frames on ws:<ws>:tbl:<table>
--    are sent by the realtime_broadcast_row() trigger (SECURITY DEFINER, postgres has BYPASSRLS) and never by a client.
-- 2. WhatsApp media bucket (SEC-018): reading needs inbox.read AND pii.read in the workspace, matching conversations_select.
-- 3. Excess grants (SEC-021): authenticated and anon lose TRUNCATE, TRIGGER, REFERENCES (and MAINTAIN) on every public relation; default
--    privileges stop re-granting them. RLS never filtered TRUNCATE.
-- 4. SECURITY DEFINER views (SEC-022): v_sync_freshness becomes security_invoker (its predicate equals integrations.read, which the
--    integrations and sync_runs policies already enforce: no result changes). The other ten stay DEFINER on purpose, see the notes below.
-- 5. tenant_branding (SEC-050): anonymous callers get brand fields only (slug, name, logos, colours); tenant id, support email and the
--    demo flag are gone. The app reads only slug, brand_name, brand_logo_url and brand_primary (src/lib/brand/public-brand.ts).
--
-- NOT in this file (owner decisions, see docs): moving pg_net out of public (not relocatable: drop and re-create the extension, which
-- drops net.* request history and any trigger that calls net.http_post must be re-checked), and bucket allowed_mime_types for wa-media
-- (needs the list of media types the WhatsApp connector really stores before it can be enforced).
--
-- Deploy order: safe before or after the app. Realtime clients that only use tbl:/rec:/board: topics and tbl:presence keep working.
-- Idempotent. Rollback: supabase/rollback/0036_down.sql.
begin;

-- ---------- 1. Realtime topic authorisation ----------
-- Topic shapes (src/lib/realtime/topics.ts): ws:<uuid>:tbl:<table>, ws:<uuid>:rec:<object>:<id>, ws:<uuid>:board:<pipeline>.
-- p_write is true for a client INSERT (publish / presence track). Unknown shapes are denied.
create or replace function public.realtime_topic_allowed(p_topic text, p_write boolean default false) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_re   constant text := '^ws:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:';
  v_ws   uuid;
  v_kind text;
  v_name text;
  v_perm text;
begin
  if p_topic is null or p_topic !~ v_re then return false; end if;
  v_ws := split_part(p_topic, ':', 2)::uuid;
  v_kind := split_part(p_topic, ':', 3);
  v_name := split_part(p_topic, ':', 4);
  if v_name = '' then return false; end if;

  if v_kind = 'tbl' then
    -- Clients may only publish on the workspace presence topic; every other tbl topic is server-sent.
    if p_write and v_name <> 'presence' then return false; end if;
    v_perm := case v_name
      when 'leads' then 'leads.read' when 'import_jobs' then 'leads.read'
      when 'contacts' then 'contacts.read' when 'accounts' then 'accounts.read'
      when 'deals' then 'deals.read' when 'tasks' then 'tasks.read'
      when 'activities' then 'activities.read'
      when 'conversations' then 'inbox.read' when 'messages' then 'inbox.read'
      -- RLS on these is member-level (campaigns, pipeline_stages) or per object (comments, records): membership is the matching rule
      when 'campaigns' then null when 'pipeline_stages' then null when 'comments' then null when 'records' then null
      when 'presence' then null
      else 'deny' end;
  elsif v_kind = 'rec' then
    v_perm := case v_name
      when 'lead' then 'leads.read' when 'contact' then 'contacts.read' when 'account' then 'accounts.read'
      when 'deal' then 'deals.read' when 'task' then 'tasks.read'
      else null end;   -- campaign and custom objects: member-level, the page checks the record itself
  elsif v_kind = 'board' then
    if p_write then return false; end if;
    v_perm := 'deals.read';
  else
    return false;
  end if;

  if v_perm = 'deny' then return false; end if;
  if v_perm is null then
    return v_ws in (select public.member_ws_ids());
  end if;
  return v_ws in (select authz.ws_with(v_perm, 'own'));
end $$;

revoke all on function public.realtime_topic_allowed(text, boolean) from public, anon;
grant execute on function public.realtime_topic_allowed(text, boolean) to authenticated;

do $$
begin
  -- realtime.messages exists on Supabase only; skip quietly elsewhere (plain Postgres test databases).
  if to_regclass('realtime.messages') is null then return; end if;
  execute 'drop policy if exists realtime_ws_members_select on realtime.messages';
  execute 'drop policy if exists realtime_ws_members_insert on realtime.messages';
  execute $p$create policy realtime_ws_members_select on realtime.messages for select to authenticated
             using (extension in ('broadcast', 'presence') and public.realtime_topic_allowed(realtime.topic(), false))$p$;
  execute $p$create policy realtime_ws_members_insert on realtime.messages for insert to authenticated
             with check (extension in ('broadcast', 'presence') and public.realtime_topic_allowed(realtime.topic(), true))$p$;
end $$;

-- ---------- 2. WhatsApp media bucket ----------
do $$
begin
  if to_regclass('storage.objects') is null then return; end if;
  execute 'drop policy if exists wa_media_read on storage.objects';
  -- Path layout: <something>/<workspace uuid>/...; a non-uuid second segment matches nothing (no cast error).
  execute $p$create policy wa_media_read on storage.objects for select to authenticated
    using (bucket_id = 'wa-media'
           and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           and ((storage.foldername(name))[2])::uuid in (select authz.ws_with('inbox.read', 'own'))
           and ((storage.foldername(name))[2])::uuid in (select authz.ws_with('pii.read', 'own')))$p$;
end $$;

-- ---------- 3. Excess table privileges ----------
revoke truncate, trigger, references on all tables in schema public from authenticated, anon;
do $$
begin
  if current_setting('server_version_num')::int >= 170000 then
    execute 'revoke maintain on all tables in schema public from authenticated, anon';
  end if;
end $$;
-- New tables created by postgres in public no longer inherit them (the migration role cannot alter supabase_admin's own defaults; it creates no public tables here).
alter default privileges for role postgres in schema public revoke truncate, trigger, references on tables from authenticated, anon;

-- ---------- 4. SECURITY DEFINER views ----------
-- Converted: v_sync_freshness (filter = integrations.read; integrations and sync_runs RLS use exactly that permission and the same
-- four system roles hold it: owner, sales_manager, marketing, data). Result sets do not change.
alter view public.v_sync_freshness set (security_invoker = true);
-- Kept DEFINER, each covered by supabase/tests/0036_db_exposure_hardening.test.sql:
--   v_leads_masked, v_contacts_masked, v_messages_masked, v_conversations_masked: their purpose is to serve MASKED columns to readers
--     whose base-table access is narrower; as INVOKER they would return nothing for those readers.
--   v_backup_latest: has a platform-wide arm (workspace_id is null) that RLS on backup_checks hides.
--   v_campaign_perf, v_campaign_reach_profile, v_funnel_daily, v_pipeline_summary, v_rep_scorecard: aggregate across tables with
--     different RLS scopes; INVOKER would silently change their numbers. Convert one by one with a product decision.
-- All are security_barrier, filter on the caller's workspaces and are not granted to anon.

-- ---------- 5. tenant_branding: brand fields only ----------
drop function if exists public.tenant_branding(text, text);
create function public.tenant_branding(p_slug text default null, p_domain text default null)
returns table (slug text, brand_name text, brand_logo_url text, brand_logo_dark_url text, brand_favicon_url text, brand_primary text, brand_accent text)
language sql stable security definer set search_path = '' as $$
  select t.slug, t.brand_name, t.brand_logo_url, t.brand_logo_dark_url, t.brand_favicon_url, t.brand_primary, t.brand_accent
    from public.tenants t
   where t.status = 'active'
     and ((p_slug is not null and t.slug = p_slug) or (p_domain is not null and t.custom_domain = lower(p_domain)))
   limit 1
$$;
revoke all on function public.tenant_branding(text, text) from public;
grant execute on function public.tenant_branding(text, text) to anon, authenticated, service_role;

commit;
