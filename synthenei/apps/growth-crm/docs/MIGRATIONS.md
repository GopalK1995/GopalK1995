# Migrations: reproducibility, live mapping and rename plan (AUD-062)

Owner decision 1 Dec 2026: GO. Written by agent F56. Nothing in this document was applied to the live database: the live history was only READ
(`select` on `supabase_migrations.schema_migrations` through `list_migrations`, 1 Dec 2026).

## 1. What was wrong

- Repo names were `0001_core.sql`, `0021b_*`, `0022n_*` (no timestamp); the live ledger has 14-digit versions and the SAME names (`0001_core` ... `0039_org_state_write_enforcement`). The Supabase CLI wants `<version>_<name>.sql`.
- The eight `0021e_batch4_needs_*` files were applied in a different order from their alphabetical order.
- `schema.sql` stopped at 0011 (22 Oct); the README said so.
- Three files (0031, 0032, 0037) exist but are NOT applied live, while the later 0033-0036, 0038 and 0039 are.

## 2. Rename plan (done in the repo, live DB untouched)

Rule: new file name = `<live version>_<live name>.sql`. Because the live name already is `NNNN_name`, the CLI compares (version, name) with the ledger and finds local == remote, so **no `supabase migration repair` and no change to the live ledger is needed.** Done with `git mv` (history kept). Code that read files by name (`sql-parity.test.ts`, `fanout-handlers.test.ts`, `required-fields-trigger.test.ts`, `scripts/gen-authz-seed.mjs`) now resolves the logical name `NNNN_name.sql` to the timestamped file. Rollback scripts keep their `NNNN_down.sql` names (the CLI ignores that folder). `supabase/apply-all-0004-to-seed.sql` is a historical bundle and is unchanged.

Reserved versions for the three files that are not applied live (so a fresh `db reset` runs them in logical order): 0031 = 20261201025400, 0032 = 20261201025410, 0037 = 20261201025600. New files 0040-0044 use 20261201170000..170400 (later than every live version).

**When the owner applies a pending file.** The MCP `apply_migration` stamps the apply time as the version, so the live ledger then holds e.g. `20261202093000_0031_consent_hmac_backfill` while the repo has `20261201025400_0031_...`. Either (a) apply with `supabase db push --include-all` (uses the repo version), or (b) after an MCP apply run `supabase migration repair --status applied <repo version>` and `supabase migration repair --status reverted <mcp version>` (or rename the repo file to the live version). Then update `supabase/live-migration-history.json` (move the row from `pending` to `applied`); the vitest suite `src/lib/db/__tests__/migrations.test.ts` fails if a live-applied migration has no matching file.

## 3. Mapping table (repo old name -> new name -> live version)

| Old repo file | New repo file | Live version | State |
|---|---|---|---|
| `0001_core.sql` | `20261013034010_0001_core.sql` | 20261013034010 | applied live |
| `0002_triggers.sql` | `20261013034156_0002_triggers.sql` | 20261013034156 | applied live |
| `0003_rls.sql` | `20261013034329_0003_rls.sql` | 20261013034329 | applied live |
| `0004_workspaces.sql` | `20261013042501_0004_workspaces.sql` | 20261013042501 | applied live |
| `0005_triggers_ws.sql` | `20261013042502_0005_triggers_ws.sql` | 20261013042502 | applied live |
| `0006_rls_ws.sql` | `20261013042503_0006_rls_ws.sql` | 20261013042503 | applied live |
| `0007_rpcs.sql` | `20261013042504_0007_rpcs.sql` | 20261013042504 | applied live |
| `0008_views.sql` | `20261013042505_0008_views.sql` | 20261013042505 | applied live |
| `0009_grants.sql` | `20261013042506_0009_grants.sql` | 20261013042506 | applied live |
| `0010_fk_indexes.sql` | `20261013042507_0010_fk_indexes.sql` | 20261013042507 | applied live |
| `0011_crm_views.sql` | `20261013042510_0011_crm_views.sql` | 20261013042510 | applied live |
| `0012_tenant_config.sql` | `20261022014701_0012_tenant_config.sql` | 20261022014701 | applied live |
| `0013_authz_core.sql` | `20261108044903_0013_authz_core.sql` | 20261108044903 | applied live |
| `0014_event_bus_jobs_audit.sql` | `20261108045024_0014_event_bus_jobs_audit.sql` | 20261108045024 | applied live |
| `0015_integrations_webhooks_api.sql` | `20261108045127_0015_integrations_webhooks_api.sql` | 20261108045127 | applied live |
| `0016_rls_v2.sql` | `20261108045237_0016_rls_v2.sql` | 20261108045237 | applied live |
| `0017_metadata.sql` | `20261108045421_0017_metadata.sql` | 20261108045421 | applied live |
| `0018_collab_realtime.sql` | `20261108045518_0018_collab_realtime.sql` | 20261108045518 | applied live |
| `0019_connector_domain.sql` | `20261108045705_0019_connector_domain.sql` | 20261108045705 | applied live |
| `0020_entitlements_billing_privacy.sql` | `20261108045801_0020_entitlements_billing_privacy.sql` | 20261108045801 | applied live |
| `0021_ai_hooks_embeddings.sql` | `20261108050204_0021_ai_hooks_embeddings.sql` | 20261108050204 | applied live |
| `0021b_views_read_only.sql` | `20261108052203_0021b_views_read_only.sql` | 20261108052203 | applied live |
| `0021c_t036_meta_assets.sql` | `20261121060707_0021c_t036_meta_assets.sql` | 20261121060707 | applied live |
| `0021d_social_metrics.sql` | `20261121060746_0021d_social_metrics.sql` | 20261121060746 | applied live |
| `0021e_batch4_needs_whatsapp.sql` | `20261121073426_0021e_batch4_needs_whatsapp.sql` | 20261121073426 | applied live |
| `0021e_batch4_needs_payments.sql` | `20261121073431_0021e_batch4_needs_payments.sql` | 20261121073431 | applied live |
| `0021e_batch4_needs_email.sql` | `20261121073435_0021e_batch4_needs_email.sql` | 20261121073435 | applied live |
| `0021e_batch4_needs_google.sql` | `20261121073439_0021e_batch4_needs_google.sql` | 20261121073439 | applied live |
| `0021e_batch4_needs_imports.sql` | `20261121073444_0021e_batch4_needs_imports.sql` | 20261121073444 | applied live |
| `0021e_batch4_needs_custom_objects.sql` | `20261121073448_0021e_batch4_needs_custom_objects.sql` | 20261121073448 | applied live |
| `0021e_batch4_needs_pipelines.sql` | `20261121073452_0021e_batch4_needs_pipelines.sql` | 20261121073452 | applied live |
| `0021e_batch4_needs_email_fk_index.sql` | `20261121073521_0021e_batch4_needs_email_fk_index.sql` | 20261121073521 | applied live |
| `0022_fk_indexes.sql` | `20261121074451_0022_fk_indexes.sql` | 20261121074451 | applied live |
| `0022b_audit_redacted_layouts_version.sql` | `20261121074743_0022b_audit_redacted_layouts_version.sql` | 20261121074743 | applied live |
| `0022c_pipeline_stage_save_guards.sql` | `20261121074908_0022c_pipeline_stage_save_guards.sql` | 20261121074908 | applied live |
| `0022d_soft_delete_purge_job.sql` | `20261121074951_0022d_soft_delete_purge_job.sql` | 20261121074951 | applied live |
| `0022e_list_composite_indexes.sql` | `20261121075030_0022e_list_composite_indexes.sql` | 20261121075030 | applied live |
| `0022f_revoke_trigger_fn_execute.sql` | `20261121075102_0022f_revoke_trigger_fn_execute.sql` | 20261121075102 | applied live |
| `0022g_search_trgm_indexes.sql` | `20261121075314_0022g_search_trgm_indexes.sql` | 20261121075314 | applied live |
| `0022h_event_types_batch5.sql` | `20261121134418_0022h_event_types_batch5.sql` | 20261121134418 | applied live |
| `0022i_linkedin_assets.sql` | `20261121134423_0022i_linkedin_assets.sql` | 20261121134423 | applied live |
| `0022j_gbp.sql` | `20261121134427_0022j_gbp.sql` | 20261121134427 | applied live |
| `0022k_ical.sql` | `20261121134433_0022k_ical.sql` | 20261121134433 | applied live |
| `0022l_inbox_lookup_indexes.sql` | `20261121134437_0022l_inbox_lookup_indexes.sql` | 20261121134437 | applied live |
| `0022m_connector_gates_batch5.sql` | `20261121134441_0022m_connector_gates_batch5.sql` | 20261121134441 | applied live |
| `0022n_booking_field_defs.sql` | `20261121134446_0022n_booking_field_defs.sql` | 20261121134446 | applied live |
| `0023_tenants_update_guard.sql` | `20261201024819_0023_tenants_update_guard.sql` | 20261201024819 | applied live |
| `0024_meta_deletion_requests.sql` | `20261201024841_0024_meta_deletion_requests.sql` | 20261201024841 | applied live |
| `0025_rpc_lockdown.sql` | `20261201024941_0025_rpc_lockdown.sql` | 20261201024941 | applied live |
| `0026_events_audit_privacy.sql` | `20261201025041_0026_events_audit_privacy.sql` | 20261201025041 | applied live |
| `0027_sync_status_skipped_no_data.sql` | `20261201025226_0027_sync_status_skipped_no_data.sql` | 20261201025226 | applied live |
| `0028_deal_required_fields_trigger.sql` | `20261201025245_0028_deal_required_fields_trigger.sql` | 20261201025245 | applied live |
| `0029_sla_business_hours.sql` | `20261201025305_0029_sla_business_hours.sql` | 20261201025305 | applied live |
| `0030_consent_hmac_pepper.sql` | `20261201025352_0030_consent_hmac_pepper.sql` | 20261201025352 | applied live |
| `0031_consent_hmac_backfill.sql` | `20261201025400_0031_consent_hmac_backfill.sql` | 20261201025400 | PENDING (not applied) |
| `0032_consent_evidence_dsr_workflow.sql` | `20261201025410_0032_consent_evidence_dsr_workflow.sql` | 20261201025410 | PENDING (not applied) |
| `0033_authz_ts_sql_parity.sql` | `20261201025420_0033_authz_ts_sql_parity.sql` | 20261201025420 | applied live |
| `0034_ai_usage_reserve.sql` | `20261201025451_0034_ai_usage_reserve.sql` | 20261201025451 | applied live |
| `0035_platform_admin_sessions.sql` | `20261201025521_0035_platform_admin_sessions.sql` | 20261201025521 | applied live |
| `0036_db_exposure_hardening.sql` | `20261201025552_0036_db_exposure_hardening.sql` | 20261201025552 | applied live |
| `0037_invite_apikey_support_rules.sql` | `20261201025600_0037_invite_apikey_support_rules.sql` | 20261201025600 | PENDING (not applied) |
| `0038_seat_limit_enforcement.sql` | `20261201161542_0038_seat_limit_enforcement.sql` | 20261201161542 | applied live |
| `0039_org_state_write_enforcement.sql` | `20261201161755_0039_org_state_write_enforcement.sql` | 20261201161755 | applied live |
| `(new file)` | `20261201170000_0040_tenant_scope_checks.sql` | 20261201170000 | new, not applied |
| `(new file)` | `20261201170100_0041_audit_fk_integrity.sql` | 20261201170100 | new, not applied |
| `(new file)` | `20261201170200_0042_money_fx_model.sql` | 20261201170200 | new, not applied |
| `(new file)` | `20261201170300_0043_connection_uniqueness_ga4_key.sql` | 20261201170300 | new, not applied |
| `(new file)` | `20261201170400_0044_soft_delete_policy.sql` | 20261201170400 | new, not applied |

## 4. Reproducing a database from the repo

1. `supabase start` (Docker) or a scratch Supabase project; `supabase db reset` applies `supabase/migrations/*` in version order.
2. Diff `supabase db dump --schema public` (and `auth`/`private` objects the app owns) against the live project dump.
3. `node scripts/run-pgtap.mjs supabase/tests/*.test.sql` against that scratch database.
Status: NOT run (no Docker, no scratch project available to the agent). `schema.sql` is regenerated as a concatenation (`node scripts/gen-schema-sql.mjs`), which proves nothing about equality with production until step 2 is done. UNVERIFIED. Also UNVERIFIED: that the older migrations (0001-0022n) replay cleanly on an empty database; they were applied over time on a live project (0001 even has a guard for a pre-existing landing table), and the 0021e group in particular was applied out of alphabetical order.

## 5. Rollback policy

See `supabase/README.md` section 18: forward-fix by default (additive migrations, expand/contract), down script for every non-additive migration, never run unreviewed. Coverage now: down scripts exist for 0016, 0019, 0020, 0032, 0035-0039 and 0040-0044. Migrations 0004 (drops columns) and the 0013-0015, 0017, 0018, 0021*, 0022* groups have none: for those the policy is forward-fix; writing retroactive down scripts is not worth the risk of an untested destructive script.

## 6. types.ts

`supabase/types.ts` was NOT regenerated: the generator needs the live project's output (about 12k lines) and the live schema does not yet contain 0031/0032/0037/0040-0044, so a regeneration today would be wrong the moment the owner applies them. Regenerate right after the owner applies migrations: `supabase gen types typescript --project-id evybdanqxgkjoybrvzru > supabase/types.ts`. UNVERIFIED drift today.
