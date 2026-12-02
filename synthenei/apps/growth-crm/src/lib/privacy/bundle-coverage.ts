// What the access bundle (bundle.ts) does with every table in the database. A test fails when a migration creates a table that is not
// listed here, so a new table cannot silently fall outside the right of access. Pure.

/** Tables read into the bundle. */
export const BUNDLE_TABLES = [
  "accounts", "activities", "agent_runs", "ai_audit", "ai_insights", "audit_log", "calendar_events", "comments", "consent_log", "contacts",
  "conversations", "deal_stage_history", "deals", "email_suppressions", "events", "external_links", "integrations", "lead_events", "leads",
  "messages", "notifications", "payments", "privacy_requests", "record_links", "records", "reviews", "tasks", "visitor_consents",
  "webhook_deliveries", "webhook_endpoints",
] as const;

/** Tables that may hold something about a person but are not copied. Listed in every bundle's manifest with the reason. */
export const NOT_INCLUDED: { source: string; reason: string }[] = [
  { source: "connected tools", reason: "copies held by outside services must be requested from, or exported at, that service" },
  { source: "embeddings", reason: "derived search vectors generated from the records in this file" },
  { source: "webhook_inbox", reason: "raw incoming provider payloads are not linked to a person and can hold several people's data" },
  { source: "sync_runs", reason: "technical sync samples are not linked to a person" },
  { source: "import_jobs", reason: "uploaded import files and error reports are not indexed by person" },
  { source: "idempotency_keys", reason: "short-lived stored API responses are not indexed by person" },
  { source: "api_request_log", reason: "technical request log of API callers, not indexed by data principal" },
  { source: "meta_deletion_requests", reason: "keyed by a Meta user id, which is not linked to CRM records" },
  { source: "privacy_tokens", reason: "one-time security tokens, stored only as hashes" },
];

/** Tables with nothing about a data principal: configuration, staff accounts, aggregates and platform bookkeeping. */
export const NOT_SUBJECT_TABLES = [
  "ad_accounts", "agent_triggers", "agents", "ai_policies", "ai_providers", "ai_usage", "api_keys", "audience_segments", "backup_alert_rules",
  "backup_checks", "campaign_daily_metrics", "campaigns", "connector_availability", "connector_catalog", "email_identities", "event_types",
  "field_defs", "follows", "ga4_daily", "gbp_daily", "ical_export_tokens", "ical_feeds", "integration_field_maps", "invitations", "invoice_series",
  "invoices", "job_runs", "layouts", "linkedin_assets", "memberships", "message_templates", "meta_assets", "notice_versions", "notification_prefs",
  "notification_rules", "oauth_states", "object_types", "org_admin_policies", "permissions", "pipeline_stages", "pipelines", "plans",
  "platform_admin_sessions", "platform_admins", "profiles", "rate_limits", "relationship_tuples", "retention_policies", "role_permissions", "roles",
  "sales_targets", "saved_views", "scheduled_jobs", "social_account_metrics_daily", "social_accounts", "social_post_metrics_daily", "social_posts",
  "soft_delete_policy", "support_sessions", "sync_cursors", "team_members", "teams", "tenant_config", "tenant_config_history", "tenant_subscriptions",
  "tenants", "territories", "usage_counters", "wa_numbers", "workspaces",
] as const;
