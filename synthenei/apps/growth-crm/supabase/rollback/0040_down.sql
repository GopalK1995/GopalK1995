-- ROLLBACK for 0040_tenant_scope_checks.sql. Manual, one transaction. NOT applied by any agent. No data is touched.
begin;
do $$
declare t text;
begin
  foreach t in array array['audit_log', 'job_runs', 'scheduled_jobs', 'webhook_inbox', 'api_request_log', 'backup_checks', 'backup_alert_rules'] loop
    execute format('alter table public.%I drop constraint if exists %I', t, 'chk_' || t || '_tenant_scope');
  end loop;
end $$;
drop trigger if exists a00_job_runs_tenant on public.job_runs;
drop trigger if exists a00_api_request_log_tenant on public.api_request_log;
commit;
