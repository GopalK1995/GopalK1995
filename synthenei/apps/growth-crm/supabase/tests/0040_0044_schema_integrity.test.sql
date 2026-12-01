-- pgTAP for 0040..0044 schema integrity (AUD-086). Branch DB only: node scripts/run-pgtap.mjs supabase/tests/0040_0044_schema_integrity.test.sql
-- One transaction, rolled back. Needs 0040..0044 applied. NOT run by the agent that wrote it (no branch database): UNVERIFIED as a file;
-- the same assertions were exercised on the live project inside a BEGIN ... forced-ROLLBACK block on 1 Dec 2026.
begin;
select plan(14);

select has_table('public', 'soft_delete_policy', '0044 policy table exists');
select is((select count(*)::int from information_schema.columns c
            where c.table_schema = 'public' and c.column_name = 'deleted_at'
              and exists (select 1 from information_schema.tables t where t.table_schema = 'public' and t.table_name = c.table_name and t.table_type = 'BASE TABLE')
              and not exists (select 1 from public.soft_delete_policy p where p.table_name = c.table_name and p.policy = 'soft_delete')),
          0, 'every table with deleted_at is declared soft_delete in soft_delete_policy');

select is((select count(*)::int from pg_constraint where conname in (
  'chk_audit_log_tenant_scope', 'chk_job_runs_tenant_scope', 'chk_scheduled_jobs_tenant_scope', 'chk_webhook_inbox_tenant_scope',
  'chk_api_request_log_tenant_scope', 'chk_backup_checks_tenant_scope', 'chk_backup_alert_rules_tenant_scope')), 7, '0040 seven tenant-scope checks');

insert into public.tenants (id, slug, name, brand_name, status) values ('10000000-0000-4000-8000-000000004001', 'tap40-a', 'Tap40 A', 'Tap40 A', 'active');
insert into public.workspaces (id, tenant_id, name, slug) values ('20000000-0000-4000-8000-000000004001', '10000000-0000-4000-8000-000000004001', 'Tap40 ws', 'tap40-ws');
insert into public.job_runs (queue, kind, workspace_id) values ('tap40', 'tap40', '20000000-0000-4000-8000-000000004001');
select is((select tenant_id from public.job_runs where queue = 'tap40'), '10000000-0000-4000-8000-000000004001'::uuid, '0040 job_runs derives tenant_id from workspace_id');
alter table public.job_runs disable trigger a00_job_runs_tenant;
select throws_ok($$update public.job_runs set tenant_id = null where queue = 'tap40'$$, '23514', null, '0040 a workspace row without tenant is rejected');
alter table public.job_runs enable trigger a00_job_runs_tenant;
select lives_ok($$insert into public.job_runs (queue, kind) values ('tap40-platform', 'tap40')$$, '0040 platform row (null, null) is allowed');

select is((select count(*)::int from pg_constraint where contype = 'f' and convalidated and conname in (
  'api_keys_created_by_fkey', 'import_jobs_created_by_fkey', 'integrations_connected_by_fkey', 'payments_created_by_fkey',
  'webhook_endpoints_created_by_fkey', 'org_admin_policies_updated_by_fkey', 'platform_admin_sessions_revoked_by_fkey',
  'oauth_states_user_id_fkey', 'idempotency_keys_key_id_fkey')), 9, '0041 nine validated FKs');

select col_default_is('public', 'invoices', 'currency', 'INR'::text, '0042 invoices.currency defaults to INR');
select throws_ok($$insert into public.payments (tenant_id, workspace_id, provider, amount_paise, currency)
                   values ('10000000-0000-4000-8000-000000004001', '20000000-0000-4000-8000-000000004001', 'x', 1, 'inr')$$,
                 '23514', null, '0042 lower-case currency rejected');
select has_column('public', 'deals', 'fx_rate_to_inr', '0042 deals.fx_rate_to_inr');
select has_column('public', 'campaign_daily_metrics', 'spend_currency', '0042 campaign_daily_metrics.spend_currency');

select has_index('public', 'integrations', 'integrations_ws_connector_account_uq', '0043 unique (workspace, connector, external_account)');
select has_column('public', 'ga4_daily', 'dim_key', '0043 ga4_daily.dim_key');
select has_index('public', 'ga4_daily', 'ga4_daily_ws_day_dim_uq', '0043 unique (workspace, day, dim_key)');

select * from finish();
rollback;
