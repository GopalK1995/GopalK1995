-- 0040 tenant_scope_checks (AUD-086 / BE-043). NOT applied by the agent that wrote it; the owner applies it.
--
-- Nullable tenant_id / workspace_id exist on seven operational tables because a NULL scope means "platform row" (cron ticks, platform
-- audit, global alert rules). Nothing stopped a TENANT row from losing its tenant (a missing tenant looked identical to a platform row).
-- Invariant added: a row tied to a workspace MUST carry its tenant:   workspace_id is null  OR  tenant_id is not null.
-- A platform row stays (null, null). tenant_id without workspace_id stays legal (tenant-level rows).
--
-- Why it cannot break writers: audit_log gets tenant_id from the audited row (every audited table with workspace_id has a NOT NULL
-- tenant_id, checked on the live project); backup_checks, backup_alert_rules, scheduled_jobs, webhook_inbox already derive tenant_id from
-- the workspace by trigger a00_*_tenant; job_runs and api_request_log had no such trigger, so this migration adds the same one
-- (set_tenant_from_workspace, fills tenant_id from workspace_id, no-op when workspace_id is null).
-- Live data when written (SELECT, 1 Dec 2026): 0 violating rows in all seven tables (audit_log 2981 rows, job_runs 2373, others tiny).
-- Skipped on purpose (reported in docs/DATA-MODEL-POLICY.md): roles (already CHECK is_system = tenant_id is null),
-- object_types and layouts (workspace_id null = system template, preset seeding may create workspace-scoped system rows),
-- follows / team_members / sync_cursors (no scope column at all: needs a design decision, not a CHECK).
-- Idempotent. Rollback: supabase/rollback/0040_down.sql. pgTAP: supabase/tests/0040_0044_schema_integrity.test.sql.
begin;

drop trigger if exists a00_job_runs_tenant on public.job_runs;
create trigger a00_job_runs_tenant before insert or update of workspace_id, tenant_id on public.job_runs
  for each row execute function public.set_tenant_from_workspace();
drop trigger if exists a00_api_request_log_tenant on public.api_request_log;
create trigger a00_api_request_log_tenant before insert or update of workspace_id, tenant_id on public.api_request_log
  for each row execute function public.set_tenant_from_workspace();

do $$
declare t text;
begin
  foreach t in array array['audit_log', 'job_runs', 'scheduled_jobs', 'webhook_inbox', 'api_request_log', 'backup_checks', 'backup_alert_rules'] loop
    if not exists (select 1 from pg_constraint where conrelid = format('public.%I', t)::regclass and conname = 'chk_' || t || '_tenant_scope') then
      execute format('alter table public.%I add constraint %I check (workspace_id is null or tenant_id is not null)', t, 'chk_' || t || '_tenant_scope');
    end if;
  end loop;
end $$;

commit;
