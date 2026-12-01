# Growth CRM: Supabase backend

| | |
|---|---|
| Project | **Lawsome** · ref `evybdanqxgkjoybrvzru` · region `ap-southeast-1` · Postgres 17 |
| API URL | `https://evybdanqxgkjoybrvzru.supabase.co` |
| Source of truth | `supabase/migrations/`, named `<14-digit version>_<NNNN[x]_name>.sql` (Supabase CLI format, applied in filename order = the live order). `schema.sql` is **generated** (`node scripts/gen-schema-sql.mjs`); do not edit it. Mapping, drift and rollback policy: section 18 and `docs/MIGRATIONS.md`. |
| Generated types | `supabase/types.ts` (from the live project) |
| Seed | `supabase/seed/seed.sql` (synthetic), `seed/assign_owners.sql`, `seed/reset_demo.sql` |

## 1. Migrations

| File | What it does |
|---|---|
| `0001_core.sql` | Enums and tables (originally tenant-scoped), indexes |
| `0002_triggers.sql` | updated_at, audit (PII masked), signup to profile, lead assignment, first-response task, deal stage history |
| `0003_rls.sql` | RLS on every table, first tenant/role policy set (superseded by 0006) |
| `0004_workspaces.sql` | **Workspace model:** `workspaces`, `memberships`, `platform_admins`, `support_sessions`; `workspace_id` on every business table (tenant_id derived by trigger); unique keys per workspace; roles move from profiles to memberships; RLS helpers |
| `0005_triggers_ws.sql` | Trigger functions rewritten per workspace; membership guard; admin/member exclusivity; audit stamps `workspace_id` + `support_session_id` |
| `0006_rls_ws.sql` | Every policy rewritten per workspace (see section 3) |
| `0007_rpcs.sql` | `submit_lead`, `track_event`, `erase_lead`, `my_workspaces`, `invite_member`, `create_workspace`, `admin_create_tenant`, `start/end_support_session`, `admin_workspace_stats`, `admin_set_tenant_status`, `tenant_branding` |
| `0008_views.sql` | Aggregate views (`v_*`), workspace + role filtered |
| `0009_grants.sql` | anon: intake RPCs only. authenticated: tables (RLS), helpers, app RPCs. Default privileges closed to anon |

**Apply.** Use the Supabase MCP `apply_migration` (one call per file, `name` = the file name without the version prefix and `.sql`, e.g. `0039_org_state_write_enforcement`; the MCP stamps its own version, so a file applied this way gets a NEW live version and `docs/MIGRATIONS.md` explains how to keep the history in step) or `supabase db push`. You can also paste the files into the SQL editor in order. Statements that contain `DROP`/`DELETE` (0004, 0007, `reset_demo.sql`) need explicit user confirmation in the MCP. Check what is live with `list_migrations`.

**Local check (no Supabase needed).** You need PG 16+, a stub with the roles `anon`, `authenticated` and `service_role`, `auth.users(id, email, email_confirmed_at)`, `auth.uid()` (from `request.jwt.claim.sub`) and `auth.jwt()` (from `request.jwt.claims`). Apply `0001`..`0009`, then `seed/seed.sql`, with `psql -v ON_ERROR_STOP=1`.

## 2. Tenancy model

```
tenants (white-label org: branding, plan, status, primary_owner_id)
  └─ workspaces (isolation boundary: name, slug, region_label, SLA, business hours, holidays, lead intake)
       ├─ memberships (user × workspace × role)   ← a person can hold different roles in different workspaces
       └─ every business row (workspace_id NOT NULL; tenant_id is filled from the workspace by trigger a00_*_tenant)
platform_admins (Synthan operators; never also members)   support_sessions (audited break-glass, ≤ 60 min)
profiles (one per auth user: full_name, email, phone, language, last_workspace_id; no role)
```

Demo IDs (fixed, from `seed.sql`):

| Tenant | id | Workspace slug | Workspace id |
|---|---|---|---|
| `lawsome` "LAWSOME" | `10000000-0000-4000-8000-000000000001` | `lawsome-tn` "LAWSOME · Tamil Nadu" | `20000000-0000-4000-8000-000000000001` |
| | | `lawsome-kl` "LAWSOME · Kerala pilot" | `20000000-0000-4000-8000-000000000002` |
| `kaveri-demo` "Kaveri LegalTech (demo)" | `10000000-0000-4000-8000-000000000002` | `kaveri-cbe` "Kaveri · Coimbatore" | `20000000-0000-4000-8000-000000000003` |

Branding: LAWSOME `#1D5FBF` / `#0F8B8D`; Kaveri `#0F7B6C` / `#B7791F`.

## 3. RLS model

- RLS is enabled on **every** table. `anon` has **no** table or view privileges at all. It can only execute `submit_lead`, `track_event` and `tenant_branding`.
- Helpers are SECURITY DEFINER with `search_path = ''`. They read `memberships`/`support_sessions` directly, so policies never recurse:
  - `member_ws_ids()`: workspaces where the caller is an active member, plus any workspace with an active support session.
  - `role_ws_ids(variadic app_role[])`: the same, filtered by role. A support session counts as `viewer` (read_only) or `owner` (read_write).
  - `member_role_ws_ids(variadic app_role[])`: real memberships only. This is the "never during support" list: membership/invitation writes, integration and field-map writes, `leads_delete`, `erase_lead`.
  - Boolean forms for the app: `is_member(ws)`, `has_ws_role(ws, roles…)`, `has_member_role(ws, roles…)`, `ws_role(ws)`, `has_active_support_session(ws)`, `is_platform_admin()` (requires JWT `aal = 'aal2'` unless `mfa_required = false`).
- Policies use the uncorrelated form `workspace_id in (select public.role_ws_ids('owner','sales_manager'))`, which Postgres evaluates once per statement.
- Role rules per table are unchanged from the spec: a `sales_rep` sees own leads plus unassigned leads in their territory. A `viewer` gets no rows from `leads`, `contacts`, `activities` or `messages`, and uses `v_leads_masked` plus the aggregate views. Team views (`v_funnel_daily`, `v_pipeline_summary`, `v_campaign_perf`) return 0 rows to reps, and `v_rep_scorecard` returns only the rep's own row.
- Write policies require every referenced row (lead, deal, account, contact, campaign, conversation) to be visible to the caller. This blocks cross-workspace references and stops a rep from forging SLA touches on someone else's lead.
- A platform admin alone opens **only** platform tables: `tenants`, `workspaces`, `memberships`, `profiles`, `platform_admins`, `support_sessions`, `audit_log`. Business tables need an active support session. Every write during a session is stamped `actor_label='support'` and `support_session_id` in `audit_log`. Reads are not row-logged; the session row (who, workspace, reason ≥ 20 chars, mode, start/expiry/end) is the audit record, and workspace owners can read it.
- Views run as the view owner on purpose, so Viewers can read aggregates. Each view filters by workspace membership **and** role inside. The advisor flags them as `security_definer_view`; this is accepted.

## 4. Roles, users and invitations

Self sign-up gives **no access**. A profile and membership are created only from a pending invitation, and only once the email is confirmed (trigger on `auth.users` insert and on `email_confirmed_at` update).

**Deployment settings (Dashboard → Authentication):** disable public sign-ups, keep email confirmation on, and enable TOTP MFA (needed for platform admins).

Invite someone to a workspace from the app. The server action runs as the inviting user:
```ts
const { data } = await supabase.rpc('invite_member', { p_ws: wsId, p_email: email, p_role: 'sales_rep',
                                                        p_full_name: 'Arun Kumar', p_districts: ['Chennai'] });
if (data.status === 'invited') await adminClient.auth.admin.inviteUserByEmail(email); // service role, server only
// data.status === 'member_added' → the user already existed; the workspace appears in their switcher
```
- An owner can invite any role. A sales_manager can invite `sales_rep` or `viewer` only. A platform admin can only seat the **owner** of a workspace that has no active owner (bootstrap).
- From the Dashboard instead: Authentication → Users → Invite user, after inserting the invitation row:
```sql
insert into public.invitations (workspace_id, email, full_name, role, territory_districts)
values ('20000000-0000-4000-8000-000000000001', 'priya@yourfirm.example', 'Priya Raman', 'sales_manager', '{}');
```
- Change a role or deactivate someone (SQL editor, service role):
```sql
update public.memberships set role = 'viewer'  where user_id = '<auth uid>' and workspace_id = '<ws id>';
update public.memberships set is_active = false where user_id = '<auth uid>' and workspace_id = '<ws id>';
```
In the app, a user can never change their own role. A sales_manager can only move people between rep and viewer.

**Make a platform admin (super admin).** Use the SQL editor or service role only; there is deliberately no RPC for this. The account must not hold any membership:
```sql
insert into public.platform_admins (user_id, mfa_required) values ('<auth uid>', true);
```
A platform admin then works through `start_support_session(p_workspace_id, p_reason, p_mode, p_minutes)`, where p_mode is `read_only` or `read_write` and p_minutes is 15, 30 or 60, and closes it with `end_support_session(p_id, p_workspace_id)`. `admin_create_tenant(name, slug, branding jsonb, owner_email, workspace_name)` creates a tenant, its first workspace and the owner seat.

**Demo users.** None are created by SQL; the project has no auth users. To populate owners, invite the demo personas into `lawsome-tn` (owner, sales_manager, three sales_reps, marketing, data, viewer) and run `seed/assign_owners.sql`. It spreads leads by district over the reps and gives deals, tasks and activities to the lead owner.

## 5. Landing intake: `submit_lead` contract

`POST {SUPABASE_URL}/rest/v1/rpc/submit_lead` with headers `apikey: <anon/publishable key>` (and `Authorization: Bearer <anon JWT>` for legacy JWT keys):

| Param | Rule |
|---|---|
| `p_workspace` (required) | workspace slug or id; must have `lead_intake_enabled`, not archived, tenant active (landing: `NEXT_PUBLIC_LEAD_WORKSPACE`, default `lawsome-tn`) |
| `p_full_name` | 2-120 chars |
| `p_email` | ≤ 160, `x@y.zz`; dedupe on `lower(email)` per workspace (repeat submit refreshes last touch + consents) |
| `p_phone` | optional, `+?` 8-15 digits after stripping |
| `p_firm_name` | ≤ 160; creates an `accounts` row only for a new lead |
| `p_role_title` | one of `Managing partner / owner`, `Senior advocate / practice head`, `Associate / lawyer`, `Legal operations / admin`, `Other` |
| `p_city`, `p_practice_area` | ≤ 80 |
| `p_district` | TN districts / Puducherry / Kerala districts, otherwise stored null |
| `p_consent_followup` | **must be true** (else error); `p_consent_whatsapp`, `p_consent_marketing` optional |
| `p_notice_version` | ≤ 20, default `v1` |
| `p_utm` | object; only `source/medium/campaign/term/content` (or `utm_*`) string values kept, 120 chars each; ≤ 2 KB |
| `p_click_ids` | only `gclid/fbclid/li_fat_id/msclkid`; ≤ 1 KB |
| `p_anon_id`, `p_landing_path` | 8-64 chars; ≤ 300 |

Writes `leads` (score and score_factors computed by rule), `consent_log` (one `granted` row per given purpose, `subject_ref = sha256(lower(email))`) and `lead_events` (`form_submit`). It returns only the lead uuid. Errors: `22023` validation (HTTP 400 from PostgREST; the route maps this to 422), `54000` throttle (5 per email per hour, 300 per workspace per 10 min; the route maps this to 429). `track_event(p_workspace, p_anon_id, p_event_name, p_path, p_utm, p_props)` accepts `page_view`, `cta_click`, `form_start`, `tour_play`, `pricing_view` and `demo_booked`, only with a consented `anon_id`.

## 6. Environment variables

| App | Variable | Notes |
|---|---|---|
| growth-crm | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + SSR client (RLS applies) |
| growth-crm | `SUPABASE_SERVICE_ROLE_KEY` | server actions only (inviteUserByEmail); never `NEXT_PUBLIC_` |
| lawsome-landing | `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`), `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_LEAD_WORKSPACE`, `PRIVACY_NOTICE_VERSION`, `LEAD_WEBHOOK_URL`, `CRM_BASE_URL` | see `.env.example` |

Values live in each app's `.env.local` (gitignored). Never commit keys.

## 7. Backups

- Supabase takes daily backups (7-day retention on Free/Pro). They do not cover Storage objects or Edge Functions, and PITR is a paid add-on. There is **no official API to read backup status**.
- So the backup job (nightly `pg_dump` / `supabase db dump` to an offsite bucket, 30-day retention) writes a **heartbeat row** into `backup_checks` (`check_kind = logical_dump`, size, `row_counts`, status). A daily check compares it to `backup_alert_rules`: no success in 26 h, a size drop over 20%, or a restore drill older than 100 days. Quarterly restore drills are logged as `restore_drill`. Rows with `workspace_id is null` are project-wide. `/data-health` reads `v_backup_latest` plus these rows.

## 8. Wiring the UI to Supabase (table → screen)

The UI should always filter by the active workspace (`ws` cookie) **and** rely on RLS. Column names below are snake_case as in `types.ts`.

| Screen | Read from | Notes |
|---|---|---|
| Workspace switcher / shell | `rpc('my_workspaces')` | id, name, slug, tenant, `branding` jsonb, `role`, `via_support_session` |
| `/` Command Center | `v_funnel_daily`, `v_pipeline_summary`, `v_campaign_perf`, `v_rep_scorecard`, `leads` (counts) | won this month = `deals.won_at` |
| `/sales` My day | `leads` (owner_id = me), `tasks` (assignee_id = me), `activities`, `v_rep_scorecard` | |
| `/leads`, `/leads/[id]` | `leads`, `lead_events`, `activities`, `tasks`, `consent_log`, `deals` | lead name = `full_name`, firm = `firm_name`, stage = `status` (+ deal stage, see spec 14 derivation), channel = `first_touch_channel` / `last_touch_channel`, score = `score` + `score_factors` |
| Viewer lists | `v_leads_masked` | no email/phone |
| `/pipeline` | `deals` + `pipeline_stages` (`key`, `label`, `position`, `probability`) + `deal_stage_history` | value = `value_inr`, close = `expected_close_on` |
| `/accounts` | `accounts` (`court_focus[]`, `practice_areas[]`, `size_band`, `lawyers_count`, `customer_status`) | |
| `/campaigns` | `campaigns`, `campaign_daily_metrics` (`spend_inr`, `impressions`, `reach`, `clicks`, `platform_leads`, …), `v_campaign_perf`, `v_campaign_reach_profile` | |
| `/analytics` | `ga4_daily`, `v_funnel_daily` | |
| `/tasks` | `tasks` (`kind`, `priority`, `assignee_id`, `due_at`, `status`) | |
| `/inbox` | `conversations`, `messages`, `message_templates` | showcase |
| `/integrations` | `integrations` (`provider`, `status`, `settings.sample_feed`, `last_sync_at`), `integration_field_maps`, `sync_runs`, `v_sync_freshness` | |
| `/data-health` | `v_backup_latest`, `backup_checks`, `backup_alert_rules` | |
| `/settings` | `memberships` + `profiles`, `invitations`, `workspaces`, `tenants` (branding: primary owner only), `consent_log`, `audit_log`, `rpc('erase_lead')` | |
| `/admin/*` | `rpc('admin_workspace_stats')`, `tenants`, `workspaces`, `memberships`, `support_sessions`, `audit_log`, `rpc('admin_create_tenant' / 'admin_set_tenant_status' / 'start_support_session' / 'end_support_session')` | aggregates only |

Next steps for the UI: replace the mock `DataSource` per screen with these reads (`supabase.from('<table>').select(...).eq('workspace_id', ws)`). Map snake_case to camelCase in the adapter. Derive the funnel stage as spec section 14 describes. Read the role from `my_workspaces()`, not from `profiles`.

## 9. Divergence from the earlier `schema.sql` reference design (commit e7ea52d)

`schema.sql` is now regenerated from the migrations. These are the intentional differences from the hand-written e7ea52d design:
1. **Workspace model** (0004-0009): `workspace_id` on every business table; roles on `memberships`; `profiles` has no role or tenant; region settings live on `workspaces`; new helpers replace `current_tenant_id/current_app_role/has_role`.
2. **FOR ALL write policies split** into insert/update/delete with the role check on INSERT too. In e7ea52d, the USING-only role check let any tenant member, including viewers, insert pipeline stages, territories, campaigns, integrations and similar rows.
3. **Reference visibility** on writes covers more columns than e7ea52d (contacts, campaigns, accounts on activities, ai_insights refs).
4. `conversations` insert is limited to owner/sales_manager or the assigned sales_rep.
5. `submit_lead` adds a utm/click-id key whitelist with value caps, extra utm→channel mappings, a rule-based score, Kerala districts, and a workspace parameter instead of a tenant slug.
6. `deal_stage_change` keeps a provided `stage_entered_at` on insert (imports/seed), and `deal_stage_history` uses it.
7. Trigger functions are not executable by any API role. Default privileges stay closed to `anon` for future objects.
8. Platform admins are a separate identity (trigger), `invite_member` gives admins only an owner-bootstrap path, and branding is editable only by `tenants.primary_owner_id` or a super admin.

## 10. Authorization core (0013, task T001)

| Object | Purpose |
|---|---|
| `permissions`, `roles`, `role_permissions` | RBAC. Six system roles (`tenant_id null`, fixed ids `30000000-...-00000000000N`) are generated from `src/lib/authz/catalog/system-roles.ts` by `scripts/gen-authz-seed.mjs` and reproduce `CAN` + `PAGE_ACCESS`. Tenants clone/edit their own roles (`roles.manage` + `org_admin_policies.allow_custom_roles`). |
| `memberships.role_id / attributes / valid_until` | `role` (enum) stays authoritative for the 0006 policies; a trigger keeps `role` and `role_id` in sync (custom role => `role = base_role`). `attributes.districts` is kept in sync with `territories` by trigger. |
| `teams`, `team_members`, `relationship_tuples` | ReBAC. Tuples are validated against the object's workspace (no cross-workspace sharing). |
| `org_admin_policies` | What the platform lets an org's admins do. Written only by `admin_set_org_admin_policy(tenant, policy, reason)` (super_admin). |
| `authz.*` | `ws_with`, `ws_with_member`, `team_user_ids`, `shared_ids`, `attr`, `cond_ok`, `check`, `explain`, `my_grants`, `valid_conditions`. `public.my_grants(ws)` is the PostgREST-reachable wrapper. |

Regenerate the seed: `npx -y -p node@22 node scripts/gen-authz-seed.mjs`; verify: `... --check` (must print `diff = 0`). 0016 switches table policies to `authz.*`; until then nothing changes for existing screens.

## 11. Event bus, jobs and audit (0014)

`events` (monthly partitions + default), `events.emit()` / `public.emit_event()`, `events.row_change()` triggers on 10 tables (no PII in payloads), 8 pgmq queues + `_dlq`, `job_runs` (+ `v_job_runs_tenant`), `scheduled_jobs`, `private.settings`, pg_cron `gcrm_tick` (every 10 s) and `gcrm_maintenance` (every 5 min). **The tick is a no-op until** `insert into private.settings values ('tick_url','https://<app>/api/jobs/tick')` **and** a Vault secret named `jobs_tick_secret` exist. `audit_log` is append-only for everyone (trigger; FK cascade of a tenant purge is the only exception), has new columns (`actor_kind, source, request_id, ip, user_agent, reason, summary`) and a widened `action` check. `rate_limit_hit(bucket, limit, window_s)` returns true while within the limit. `version` columns + `bump_version()` support optimistic concurrency. Service-only queue wrappers: `queue_send/read/archive/delete`.

## 12. Integrations, webhooks, API keys (0015)

`connector_catalog` (25) and `connector_availability` (platform-controlled; seeded, never overwritten), `integrations` extended into connections (policies now use `authz.*`), `oauth_states`, `sync_cursors`, `external_links`, `webhook_inbox` (service-written; owners see counts via `v_webhook_inbox_stats`), `webhook_endpoints`, `webhook_deliveries` and `api_request_log` (monthly partitions), `api_keys` (`key_hash` column privilege revoked: always select explicit columns, never `*`). Vault wrappers `private.put/get/delete_secret` and `public.vault_*` are `service_role` only. `public.can_contact(lead, purpose)` is the consent gate.

**Testing.** `supabase/tests/0013..0015_*.test.sql` are pgTAP files: `SUPABASE_DB_URL=<branch> node scripts/run-pgtap.mjs supabase/tests/0013_authz_core.test.sql ...`. Run migrations only on a Supabase branch first; apply each twice to prove idempotency.

## 13. RLS v2 (0016, task T011)
Every business-table policy is generated by `private.rls_v2_swap()` on the `authz.*` evaluators (`<table>_<select|insert|update|delete>`); rerunning it is idempotent. PII tables (`leads`, `contacts`, `activities`, `conversations`) also need `pii.read` for raw reads; roles without it use `v_leads_masked`, `v_contacts_masked`, `v_conversations_masked`, `v_messages_masked`. Hard delete of leads and integration / field-map writes are real-member only (never during support). A parity block inside the migration counts visible rows per identity (one active member per workspace and role found in the database) before and after the swap and aborts the migration on any difference; the only tolerated delta is `data` seeing all activities (catalogue says `activities.read` = all). On an empty database the block compares nothing. Writes follow the permission catalogue, so where the old policy was wider than the UI rules (marketing writing leads, reps creating accounts) the catalogue wins. Deviation from CONTRACTS C3.5: select policies do not add `deleted_at is null`, because PostgreSQL also checks the new row of `UPDATE ... WHERE` against the select policy and a client-side soft delete would fail. Emergency rollback: `supabase/rollback/0016_down.sql` (restores the 0006 policies). `analytics.write` is seeded for owner and marketing. `my_grants` now returns `perms[key].territory`, `policy.modules_off` and `policy.capped`.

## 14. Metadata (0017)
`object_types`, `field_defs`, `records` (custom objects), `record_links`, `pipelines`, `layouts`, `saved_views`; `custom jsonb` + GIN + validation trigger on leads, contacts, accounts, deals, tasks, campaigns, conversations. Validation is plpgsql from `field_defs` (no pg_jsonschema); `object_types.json_schema` is a compiled snapshot and `schema_version` bumps on every field change. Custom object types register `obj:<key>.read|write|delete` (owner full, sales_manager read/write) and resolve through `authz.object_table('obj:<key>')`. Pipeline stages now belong to pipelines (uniques are `(pipeline_id, key)` and `(pipeline_id, position)`, not deferrable because the legacy seed uses ON CONFLICT without a target); each workspace has a default `lead` pipeline (six stages from the enum) and a `deal` pipeline (the old stages). `leads.status` stays and is kept in sync with `leads.stage_id` by trigger; `v_pipeline_summary` lists deal pipelines only. Defaults for new tenants and workspaces come from triggers, not from `seed_workspace_defaults`.

## 15. Collaboration and realtime (0018)
`comments` (readable iff the record is readable; mentions must be able to read it; authors edit or delete for 15 minutes, `comments.moderate` removes), `notifications` (own rows; users can only set `read_at`), `notification_prefs`, `notification_rules`, `follows`, `v_activity_feed` (security_invoker; extra `events_select_readable` policy on `events`). Realtime: policies on `realtime.messages` allow only `ws:<member workspace uuid>:*` topics; row changes broadcast an id-only payload on `ws:<ws>:tbl:<table>` through `realtime.send`. `public.queue_health()` (service role) feeds `/api/health`. Event type `lead.exported` is registered. pgTAP: `supabase/tests/0016..0018`; run with `scripts/run-pgtap.mjs` against the branch DB.

## 16. Connector domain and follow-ups (0019, task T021)
New tables (RLS on every one, tenant_id derived from the workspace): `wa_numbers`, `ad_accounts`, `email_identities` (read `integrations.read`, write `integrations.manage` for real members only), `payments` (`deals.read`/`leads.read`, write `deals.write`), `calendar_events` (`activities.*`), `reviews` (`inbox.read`, write `inbox.reply`; reply status machine none, draft, pending_approval, approved, posted; the approver is always the caller, a reply is never approved or posted without one), `import_jobs` (`leads.import`, own scope sees own jobs). `message_templates` gains `provider_template_id`, `status`, `components`, `integration_id`, `rejected_reason`; `campaign_daily_metrics` gains `integration_id`, `external_campaign_id` (its `source` column already existed since 0001). Enum labels `instagram`, `sms`, `gbp`, `pending_template` are added and not used inside the migration. The hospitality `booking` custom object is seeded by `metadata.seed_hospitality_booking(tenant)` only when `tenant_config.config.preset = 'hospitality'` (trigger on `tenant_config`; `public.seed_hospitality_booking(tenant)` for owners and platform admins). A tenant whose preset comes only from the code default has no config row: call the RPC when applying the preset.
Follow-ups folded in: last active owner of a workspace cannot be demoted, deactivated or deleted (`authz.memberships_last_owner`; workspace/tenant purges exempt, deliberate removal sets `app.allow_last_owner_removal = 'on'`); `invitations.role_id` and `invite_member(..., p_role_id)` (acceptance applies the role); `save_role(...)` (SECURITY INVOKER, one transaction, optimistic on `updated_at`, error 40001 `role_conflict`); `merge_accounts` and `move_deal` (atomic, version checked, 40001 on conflict); `admin_workspace_stats` adds `region_label`, `created_at`, `primary_owner_name`; `admin_set_connector_availability` and `admin_set_tenant_branding` (reason of 8+ characters, audited), `admin_set_tenant_status(tenant, status, reason)`; `start_support_session` now writes `tenant_id`; `public.audit_record(...)` (members of the workspace, or a platform admin with a null workspace; audit_log stays append-only); platform admins read `audit_log`, `support_sessions` and their own `platform_admins` row; permission `audit.export` (owner) exists in SQL only: add it to `src/lib/authz/catalog/core.ts` and the generator in a later task. Rollbacks: `rollback/0019_down.sql`, `rollback/0020_down.sql`.

## 17. Entitlements, billing and privacy (0020, task T021)
`plans` (global, readable; `trial` and `manual` seeded with price 0, real prices are an owner decision), `tenant_subscriptions` (every tenant has one: existing tenants `manual`, new tenants `trial` for 14 days), `invoices` (number `INV/<FY>/<6 digits>`, financial year April to March IST, issued invoices immutable and undeletable), `invoice_series`, `usage_counters` + `usage_bump(metric, n, tenant)` (one atomic upsert per IST month; `usage_set` for gauges is service only), `tenant_entitlements(tenant)` (plan limits overlaid with the org admin policy, plus this month's usage), `privacy_requests` (due date = received + `tenants.privacy_response_days`, default 30; `subject_ref` must be a hash; no client delete), `retention_policies`, and `tenants.trial_ends_at / data_region / dpo_contact / privacy_response_days`. Billing reads need `billing.read`; billing writes are platform `super_admin` or `billing` only. `ai_policies` is created by 0021 (T031).

## 18. Reproducibility and rollback policy (AUD-062)

- **Names.** `20261013034010_0001_core.sql`: version = the live `supabase_migrations.schema_migrations.version`, name = the live name, so `supabase migration list` shows local == remote with no repair. Full table (68 files: 60 applied, 3 pending: 0031, 0032, 0037, 5 new: 0040-0044) in `docs/MIGRATIONS.md`; machine-readable snapshot in `supabase/live-migration-history.json` (checked by `src/lib/db/__tests__/migrations.test.ts`). Order is by version; the 0021e group therefore runs in the order it was applied (whatsapp, payments, email, google, imports, custom_objects, pipelines, email_fk_index), not alphabetically.
- **New migration.** Next number, version = UTC timestamp later than every existing one, one change per file, `begin; ... commit;`, idempotent, header says what live data was checked. Never edit an applied file: write a new one.
- **schema.sql** is the concatenation of every migration in version order (`node scripts/gen-schema-sql.mjs`, `--check` fails when stale; the vitest suite runs the check). It is NOT a pg_dump. To prove a scratch database equals production: `supabase start` (or a scratch project), `supabase db reset`, then `supabase db dump --schema public` of both and diff. That drift check has not been run yet (needs Docker or a scratch project): UNVERIFIED.
- **types.ts** is generated from the LIVE project (`supabase gen types typescript --project-id evybdanqxgkjoybrvzru`); regenerate it right after the owner applies migrations. It does not include columns of pending migrations.
- **Rollback.** Default is **forward-fix**: migrations are additive (expand), the previous app build must keep working on the new schema, and a mistake is corrected by a new migration. A down script (`supabase/rollback/NNNN_down.sql`, one transaction, header states what it loses) is written for every migration that is not purely additive or that touches data or policy. Contract steps (drop or retype a column, drop an old unique index) ship one release after the app stopped using the old shape (expand / contract). Down scripts are never run automatically and never on a guess.
- **Tests.** pgTAP files in `supabase/tests/` run against a branch database only (`node scripts/run-pgtap.mjs`), never production.
