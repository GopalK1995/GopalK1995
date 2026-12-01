-- ROLLBACK for 0043_connection_uniqueness_ga4_key.sql. Manual, one transaction. NOT applied by any agent.
-- Safe: only the additive index and the generated column are removed; no source data is touched. If the follow-up release already moved
-- the app to onConflict "workspace_id,day,dim_key", roll that app change back FIRST.
begin;
drop index if exists public.ga4_daily_ws_day_dim_uq;
alter table public.ga4_daily drop column if exists dim_key;
drop index if exists public.integrations_ws_connector_account_uq;
commit;
