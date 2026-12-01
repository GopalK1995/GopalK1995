-- Rollback of 0047_job_tick_observability: restores the 0014 private.tick() (silent no-op when unconfigured, no adaptive check).
begin;
create or replace function private.tick() returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  select s.value into v_url from private.settings s where s.key = 'tick_url';
  if v_url is null or length(trim(v_url)) = 0 then return; end if;
  select d.decrypted_secret into v_secret from vault.decrypted_secrets d where d.name = 'jobs_tick_secret' limit 1;
  if v_secret is null then return; end if;
  perform net.http_post(url := v_url, body := '{}'::jsonb,
                        headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
                        timeout_milliseconds := 5000);
end $$;
drop function if exists public.tick_alert_claim(text, int);
drop function if exists public.tick_health();
drop table if exists private.tick_log;
drop table if exists private.tick_state;
commit;
