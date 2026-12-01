# Data-model policy and what AUD-086 did and did not change

Agent F56, 1 Dec 2026. Owner: GO on AUD-086. Migrations 0040-0044 are written, tested on the live project only inside a forced-ROLLBACK
transaction (and an up+down round trip, 0 residual objects), and **NOT applied**. Live checks were SELECT only.

## Done (migration files, owner applies)

| # | Item | Migration | Live-data check (1 Dec 2026) |
|---|---|---|---|
| BE-043 | CHECK `workspace_id is null or tenant_id is not null` on audit_log, job_runs, scheduled_jobs, webhook_inbox, api_request_log (+15 partitions), backup_checks, backup_alert_rules; tenant-derive trigger added to job_runs and api_request_log | 0040 | 0 violating rows |
| BE-043 | Missing FKs on nine columns (created_by / connected_by / updated_by / revoked_by, oauth_states.user_id, idempotency_keys.key_id), partial indexes | 0041 | 0 orphans each |
| BE-046 | Money: `invoices.currency`, currency format checks, original amount + currency + rate columns on deals and campaign_daily_metrics (expand only) | 0042 | all four tables empty |
| BE-045 | Partial unique (workspace, connector, external_account) on integrations | 0043 | 0 duplicates |
| BE-053 | `ga4_daily.dim_key` (md5 of the dimension tuple) + unique (workspace, day, dim_key) | 0043 | table empty |
| BE-044 | `soft_delete_policy` table: per-table policy | 0044 | new table |

## Decisions the owner must confirm (all PROPOSED)

1. **Money model.** Store the original amount (numeric, minor-unit-safe) + ISO currency + the rate used to derive INR. INR columns stay as derived values. Contract step (retype `deals.value_inr`, rename, drop old columns) is a later release after the connectors (`connectors/google/ads/report.ts`, `connectors/meta-ads/insights.ts`, both hold a static `fx_to_inr` today) write the new columns.
2. **Soft delete.** Six tables keep `deleted_at` (contacts, leads, deals, accounts, records, comments). Proposed for the rest: tasks = hard delete (status hides it), activities / conversations / messages = append-only (removed by erase flow or retention), campaigns = status archive. Retention days are not decided (`purge_after_days` is null); extending `private.purge_soft_deleted` beyond records is BE-001 / PRIV-033.

## Skipped on purpose (would break writers or needs the app first)

- **Relax the one-connection-per-provider unique indexes** (`integrations_tenant_id_provider_key`, `integrations_ws_connector_uq`): the app upserts on them. Release order: app targets the new index, then drop the two old ones. The new index is already in 0043.
- **ga4_daily primary key swap**: `store-supabase.ts` upserts on the old column list (and its NEW_KEY with `campaign` already matches no unique index on the live table). Release: change `onConflict` to `workspace_id,day,dim_key`, then drop `ga4_daily_pkey`, promote the new index.
- **FK events.type -> event_types**: live has 0 orphan event rows and 0 orphan types, but `events.emit` runs inside business transactions and does not look up the registry; an FK would make any unregistered type abort the user's write. Needs a registry-check in `emit` (or a deferred trigger that only logs) first.
- **object_types / layouts tenant-scope CHECK**: `workspace_id is null` means "system template" and the preset seeder may create workspace-scoped system rows; rule not provable from the schema.
- **follows, team_members, sync_cursors** have no tenant or workspace column: a design change, not a constraint.
- **FKs not added**: `*_secret_id` (vault schema), polymorphic `object_id`, `from_id`, `to_id`, `subject_id`, events.* and audit_log.actor_id (append-only partitioned logs), roles.created_by / tenant_config.updated_by / tenant_config_history.changed_by / layouts.updated_by / reviews.reply_approved_by (BEFORE UPDATE guard triggers would interfere with ON DELETE SET NULL), ai_usage / ai_audit.principal_id (principal may be an agent).
- **88 JSONB columns**: no constraints added (needs per-column schemas; BE-047 remainder).
- `types.ts` is not regenerated (see docs/MIGRATIONS.md section 6); the app does not read the new columns yet.
