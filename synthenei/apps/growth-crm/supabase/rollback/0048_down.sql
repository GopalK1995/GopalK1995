-- Rollback of 0048_visitor_analytics_consent (AUD-117). Restores the 0007 track_event body (no consent check) and drops the gate.
-- Grants already stored are discarded with the table; consent_log rows written by record_visitor_consent stay (append-only evidence).
drop trigger if exists a10_lead_events_consent_gate on public.lead_events;
drop function if exists private.lead_events_consent_gate();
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
  if pg_column_size(p_props) > 2000 or pg_column_size(p_utm) > 2000 then
    raise exception 'payload too large' using errcode = '22023'; end if;
  if (select count(*) from public.lead_events
       where workspace_id = ws_id and anon_id = p_anon_id and occurred_at > now() - interval '1 minute') >= 60 then
    return;
  end if;
  insert into public.lead_events (workspace_id, lead_id, anon_id, event_name, utm, path, props)
  values (ws_id, (select lead_id from public.lead_events
                   where workspace_id = ws_id and anon_id = p_anon_id and lead_id is not null limit 1),
          p_anon_id, p_event_name, coalesce(p_utm,'{}'), left(p_path, 300), coalesce(p_props,'{}'));
end $$;
drop function if exists public.record_visitor_consent(text, text, boolean, text, text, text);
drop function if exists private.visitor_consent_since(uuid, text);
drop table if exists public.visitor_consents;
