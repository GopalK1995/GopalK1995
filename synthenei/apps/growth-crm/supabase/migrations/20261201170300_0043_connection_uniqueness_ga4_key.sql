-- 0043 connection_uniqueness_ga4_key (AUD-086 / BE-045, BE-053). NOT applied by the agent that wrote it; the owner applies it. EXPAND step only.
--
-- 1. integrations: add the target uniqueness  (workspace_id, connector_id, external_account_id)  for connected accounts
--    (partial: external_account_id is not null). It is redundant today because integrations_tenant_id_provider_key (workspace_id, provider)
--    and integrations_ws_connector_uq (workspace_id, connector_id) are stricter. Those two are NOT dropped here: the app upserts
--    integrations on them, so relaxing them (to allow two Meta pages / GA4 properties in one workspace) is a separate release together
--    with the app change. Order for that release: deploy app that targets the new index -> drop the two old unique indexes.
--    Live data when written: 54 integrations, 1 with an external account, 0 duplicates of the new key.
-- 2. ga4_daily: the primary key spans seven columns including free-text landing_page (a btree entry over ~2.7 KB fails the insert). Add
--    dim_key = md5 of the dimension tuple (channel_group, source_medium, device_category, city, landing_page, campaign) as a generated
--    column plus UNIQUE (workspace_id, day, dim_key), the replacement key. The old primary key is NOT dropped here: the store
--    (src/lib/connectors/google/ga4/store-supabase.ts) upserts on the old column list. Follow-up release: switch its onConflict to
--    "workspace_id,day,dim_key", then drop ga4_daily_pkey and promote the new unique index to the primary key.
--    Live data when written: ga4_daily has 0 rows (table rewrite is free).
-- Idempotent. Rollback: supabase/rollback/0043_down.sql.
begin;

create unique index if not exists integrations_ws_connector_account_uq
  on public.integrations (workspace_id, connector_id, external_account_id) where external_account_id is not null;

alter table public.ga4_daily add column if not exists dim_key text generated always as (
  md5(channel_group || chr(31) || source_medium || chr(31) || device_category || chr(31) || city || chr(31) || landing_page || chr(31) || campaign)
) stored;
create unique index if not exists ga4_daily_ws_day_dim_uq on public.ga4_daily (workspace_id, day, dim_key);

commit;
