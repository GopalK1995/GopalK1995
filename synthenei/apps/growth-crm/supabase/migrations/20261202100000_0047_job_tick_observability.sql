-- 0047_job_tick_observability (AUD-059 / BE-002, BE-003, BE-028, BE-052, OPS-006, OPS-007, OPS-019, OPS-021, INTG-020).
-- NOT applied; owner applies. Rollback: supabase/rollback/0047_down.sql.
-- 1. private.tick() no longer fails silently: when tick_url or the Vault secret is missing it writes a skip row (private.tick_log,
--    de-duplicated to one row per 5 minutes per reason) and stamps private.tick_state.
-- 2. Adaptive tick: it calls out only when a queue has messages OR 30 s have passed since the last call (the heartbeat keeps the
--    scheduled_jobs materialiser running; cron granularity is one minute). The pgmq check is SQL only, no HTTP.
-- 3. public.tick_health() (service_role) feeds /api/health; public.tick_alert_claim() lets the app send one alert email per cooldown.
-- Deploy order: ship the app build first (it tolerates a missing tick_health / tick_alert_claim), then apply this file.
-- The tick route keeps its auth contract (Bearer JOBS_TICK_SECRET or CRON_SECRET) and now answers 202 immediately, so pg_net's
-- 5 s timeout stops firing; old and new code and old and new DB can run together.
begin;

create table if not exists private.tick_state (
  id                int primary key check (id = 1),
  last_call_at      timestamptz,
  last_idle_at      timestamptz,
  last_skip_at      timestamptz,
  last_skip_reason  text,
  last_alert_at     timestamptz,
  last_alert_reason text
);
alter table private.tick_state enable row level security;
revoke all on private.tick_state from public, anon, authenticated;
grant select, insert, update, delete on private.tick_state to service_role;
insert into private.tick_state (id) values (1) on conflict (id) do nothing;

create table if not exists private.tick_log (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  outcome text not null check (outcome in ('skipped_no_url', 'skipped_no_secret', 'error')),
  detail  text
);
create index if not exists tick_log_at on private.tick_log (at desc);
alter table private.tick_log enable row level security;
revoke all on private.tick_log from public, anon, authenticated;
grant select, delete on private.tick_log to service_role;

create or replace function private.tick() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text; v_secret text; v_backlog bigint; v_last timestamptz; v_prev text; v_prev_at timestamptz;
begin
  select s.value into v_url from private.settings s where s.key = 'tick_url';
  select t.last_call_at, t.last_skip_reason, t.last_skip_at into v_last, v_prev, v_prev_at from private.tick_state t where t.id = 1;

  if v_url is null or length(trim(v_url)) = 0 then
    update private.tick_state set last_skip_at = now(), last_skip_reason = 'skipped_no_url' where id = 1;
    if v_prev is distinct from 'skipped_no_url' or v_prev_at is null or v_prev_at < now() - interval '5 minutes' then
      insert into private.tick_log (outcome, detail) values ('skipped_no_url', 'private.settings tick_url is not set');
      delete from private.tick_log where at < now() - interval '7 days';
    end if;
    return;
  end if;

  select d.decrypted_secret into v_secret from vault.decrypted_secrets d where d.name = 'jobs_tick_secret' limit 1;
  if v_secret is null then
    update private.tick_state set last_skip_at = now(), last_skip_reason = 'skipped_no_secret' where id = 1;
    if v_prev is distinct from 'skipped_no_secret' or v_prev_at is null or v_prev_at < now() - interval '5 minutes' then
      insert into private.tick_log (outcome, detail) values ('skipped_no_secret', 'vault secret jobs_tick_secret is not set');
      delete from private.tick_log where at < now() - interval '7 days';
    end if;
    return;
  end if;

  -- Adaptive: waiting messages (any queue except dead-letter queues) or a 30 s heartbeat.
  select coalesce(sum(m.queue_length), 0) into v_backlog from pgmq.metrics_all() m where m.queue_name not like '%\_dlq';
  if v_backlog = 0 and v_last is not null and v_last > now() - interval '30 seconds' then
    update private.tick_state set last_idle_at = now() where id = 1;
    return;
  end if;

  perform net.http_post(url := v_url, body := '{}'::jsonb,
                        headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
                        timeout_milliseconds := 5000);
  update private.tick_state set last_call_at = now(), last_skip_reason = null where id = 1;
exception when others then
  -- keep the evidence instead of failing inside pg_cron, where nobody reads the error
  insert into private.tick_log (outcome, detail) values ('error', left(sqlerrm, 300));
end $$;

-- Liveness snapshot for /api/health and the alert check. No secrets: secret presence is a boolean from vault.secrets (encrypted column not read).
create or replace function public.tick_health() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s record; v_url text; v_has_secret boolean; v_last_run timestamptz;
begin
  select * into s from private.tick_state where id = 1;
  select value into v_url from private.settings where key = 'tick_url';
  select exists (select 1 from vault.secrets where name = 'jobs_tick_secret') into v_has_secret;
  select max(started_at) into v_last_run from public.job_runs;
  return jsonb_build_object(
    'configured', (v_url is not null and length(trim(v_url)) > 0) and v_has_secret,
    'last_call_age_s', case when s.last_call_at is null then null else extract(epoch from now() - s.last_call_at)::int end,
    'last_skip_reason', s.last_skip_reason,
    'last_skip_age_s', case when s.last_skip_at is null then null else extract(epoch from now() - s.last_skip_at)::int end,
    'last_job_run_age_s', case when v_last_run is null then null else extract(epoch from now() - v_last_run)::int end,
    'recent_errors_1h', (select count(*) from private.tick_log l where l.outcome = 'error' and l.at > now() - interval '1 hour'));
end $$;
revoke all on function public.tick_health() from public, anon, authenticated;
grant execute on function public.tick_health() to service_role;

-- True for exactly one caller per cooldown window: that caller then sends the alert email.
create or replace function public.tick_alert_claim(p_reason text, p_cooldown_s int default 3600) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare v_n int;
begin
  update private.tick_state
     set last_alert_at = now(), last_alert_reason = left(p_reason, 200)
   where id = 1 and (last_alert_at is null or last_alert_at < now() - make_interval(secs => greatest(60, p_cooldown_s)));
  get diagnostics v_n = row_count;
  return v_n = 1;
end $$;
revoke all on function public.tick_alert_claim(text, int) from public, anon, authenticated;
grant execute on function public.tick_alert_claim(text, int) to service_role;

do $$
begin
  assert (select count(*) from private.tick_state) = 1, '0047: tick_state singleton missing';
end $$;

commit;
