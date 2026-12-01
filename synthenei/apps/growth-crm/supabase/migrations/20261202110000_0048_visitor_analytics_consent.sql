-- 0048 visitor analytics consent (AUD-117: PRIV-010, PRIV-011). NOT APPLIED by the author: the owner applies it (owner yes needed).
--
-- Problems closed:
--   PRIV-010  public.track_event() accepted any 8-64 character anon_id from the anon role: nothing proved the visitor had said yes to
--             analytics cookies, and no grant was recorded anywhere.
--   PRIV-011  submit_lead() attached every earlier anonymous event of an anon_id to the new lead, consented or not.
--
-- What changes:
--   * public.visitor_consents: one row per (workspace, anon_id) holding the analytics_cookies grant (granted_at, withdrawn_at, notice
--     version). RLS on, no policy, no grant to anon/authenticated: only the SECURITY DEFINER functions below read or write it.
--   * public.record_visitor_consent(): EXECUTE for service_role only (the server route POST /api/public/consent adds the evidence: an
--     HMAC of the address and a coarse user-agent class). It stores the grant, appends a consent_log row (purpose analytics_cookies,
--     captured_via cookie_banner, lead_id null, subject_ref = sha256 of the anon id, salted by the 0026 trigger) and, on withdrawal,
--     deletes the visitor's unlinked events and strips the anon_id from the linked ones.
--   * public.track_event(): same signature and grants; now refuses (42501) unless a live grant exists for that anon_id in that workspace.
--   * lead_events trigger: a row can only carry an anon_id, or have an anonymous row linked to a lead, when a live grant exists and the
--     event happened at or after the grant. submit_lead() is NOT redefined: its form_submit insert loses the anon_id and its linking
--     UPDATE becomes a no-op for a visitor without a grant, so nothing in the 0046 body changes.
-- Requires 0007 (track_event, lead_events.workspace_id) and 0026/0032 (consent_log salt and evidence). ROLLBACK: supabase/rollback/0048_down.sql.

create table if not exists public.visitor_consents (
  workspace_id   uuid not null references public.workspaces(id) on delete cascade,
  anon_id        text not null check (length(anon_id) between 8 and 64),
  purpose        public.consent_purpose not null default 'analytics_cookies' check (purpose = 'analytics_cookies'),
  granted_at     timestamptz not null default now(),
  withdrawn_at   timestamptz,
  notice_version text not null default 'v1',
  updated_at     timestamptz not null default now(),
  primary key (workspace_id, anon_id)
);
alter table public.visitor_consents enable row level security;
revoke all on public.visitor_consents from public, anon, authenticated;

create or replace function private.visitor_consent_since(p_ws uuid, p_anon text) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select c.granted_at from public.visitor_consents c
   where c.workspace_id = p_ws and c.anon_id = p_anon and c.withdrawn_at is null $$;
revoke all on function private.visitor_consent_since(uuid, text) from public, anon, authenticated;

create or replace function public.record_visitor_consent(
  p_workspace text, p_anon_id text, p_granted boolean, p_notice_version text default 'v1',
  p_ip_hash text default null, p_ua_class text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  w public.workspaces;
  v_anon text := nullif(trim(p_anon_id), '');
  v_ver  text := coalesce(nullif(left(trim(p_notice_version), 40), ''), 'v1');
  v_prev public.visitor_consents;
begin
  select ws.* into w from public.workspaces ws join public.tenants t on t.id = ws.tenant_id
   where (ws.slug = p_workspace or ws.id::text = p_workspace) and ws.lead_intake_enabled and ws.archived_at is null and t.status = 'active';
  if w.id is null then raise exception 'unknown workspace' using errcode = '22023'; end if;
  if v_anon is null or length(v_anon) not between 8 and 64 then raise exception 'anon_id required' using errcode = '22023'; end if;
  if p_granted is null then raise exception 'granted required' using errcode = '22023'; end if;

  select * into v_prev from public.visitor_consents where workspace_id = w.id and anon_id = v_anon for update;
  if p_granted then
    if v_prev.anon_id is not null and v_prev.withdrawn_at is null then return; end if;   -- already granted: keep the original grant time
    insert into public.visitor_consents (workspace_id, anon_id, granted_at, withdrawn_at, notice_version, updated_at)
    values (w.id, v_anon, now(), null, v_ver, now())
    on conflict (workspace_id, anon_id) do update set granted_at = now(), withdrawn_at = null, notice_version = excluded.notice_version, updated_at = now();
  else
    if v_prev.anon_id is null or v_prev.withdrawn_at is not null then return; end if;    -- nothing live to withdraw
    update public.visitor_consents set withdrawn_at = now(), updated_at = now() where workspace_id = w.id and anon_id = v_anon;
    delete from public.lead_events where workspace_id = w.id and anon_id = v_anon and lead_id is null;
    update public.lead_events set anon_id = null where workspace_id = w.id and anon_id = v_anon;
  end if;

  insert into public.consent_log (workspace_id, lead_id, subject_ref, purpose, action, notice_version, captured_via, ip_hash, ua_class)
  values (w.id, null, encode(sha256(convert_to('anon:' || v_anon, 'UTF8')), 'hex'), 'analytics_cookies',
          case when p_granted then 'granted' else 'withdrawn' end::public.consent_action, v_ver, 'cookie_banner',
          case when p_ip_hash ~ '^[a-f0-9]{64}$' then p_ip_hash end,
          case when p_ua_class in ('mobile', 'desktop', 'tablet', 'bot', 'unknown') then p_ua_class end);
end $$;
revoke all on function public.record_visitor_consent(text, text, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.record_visitor_consent(text, text, boolean, text, text, text) to service_role;

-- track_event: unchanged except for the consent check (before the flood guard, so a refused call never touches lead_events).
create or replace function public.track_event(
  p_workspace text, p_anon_id text, p_event_name text,
  p_path text default null, p_utm jsonb default '{}', p_props jsonb default '{}'
) returns void
language plpgsql security definer set search_path = '' as $$
declare ws_id uuid;
begin
  select ws.id into ws_id from public.workspaces ws
   where (ws.slug = p_workspace or ws.id::text = p_workspace) and ws.lead_intake_enabled and ws.archived_at is null;
  if ws_id is null then raise exception 'unknown workspace' using errcode = '22023'; end if;
  if p_event_name not in ('page_view','cta_click','form_start','tour_play','pricing_view','demo_booked') then
    raise exception 'event not allowed' using errcode = '22023'; end if;
  if p_anon_id is null or length(p_anon_id) not between 8 and 64 then
    raise exception 'anon_id required (consented visitors only)' using errcode = '22023'; end if;
  if private.visitor_consent_since(ws_id, p_anon_id) is null then
    raise exception 'analytics consent required' using errcode = '42501'; end if;
  if pg_column_size(p_props) > 2000 or pg_column_size(p_utm) > 2000 then
    raise exception 'payload too large' using errcode = '22023'; end if;
  if (select count(*) from public.lead_events
       where workspace_id = ws_id and anon_id = p_anon_id and occurred_at > now() - interval '1 minute') >= 60 then
    return;  -- silently drop floods
  end if;
  insert into public.lead_events (workspace_id, lead_id, anon_id, event_name, utm, path, props)
  values (ws_id, (select lead_id from public.lead_events
                   where workspace_id = ws_id and anon_id = p_anon_id and lead_id is not null limit 1),
          p_anon_id, p_event_name, coalesce(p_utm,'{}'), left(p_path, 300), coalesce(p_props,'{}'));
end $$;

-- Gate on lead_events: an anon_id is only stored, and an anonymous row is only linked to a lead, with a live grant and post-grant.
create or replace function private.lead_events_consent_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_since timestamptz;
begin
  if tg_op = 'INSERT' then
    if new.anon_id is not null then
      v_since := private.visitor_consent_since(new.workspace_id, new.anon_id);
      if v_since is null or new.occurred_at < v_since then new.anon_id := null; end if;
    end if;
  elsif old.lead_id is null and new.lead_id is not null and old.anon_id is not null then
    v_since := private.visitor_consent_since(old.workspace_id, old.anon_id);
    if v_since is null or old.occurred_at < v_since then new.lead_id := null; end if;   -- stay anonymous
  end if;
  return new;
end $$;
revoke all on function private.lead_events_consent_gate() from public, anon, authenticated;
drop trigger if exists a10_lead_events_consent_gate on public.lead_events;
create trigger a10_lead_events_consent_gate before insert or update of lead_id on public.lead_events
  for each row execute function private.lead_events_consent_gate();
