-- ROLLBACK for 0042_money_fx_model.sql. Manual, one transaction. NOT applied by any agent.
-- DESTRUCTIVE for the new columns only: values written to currency / *_original / fx_rate_to_inr after 0042 are lost. Export them first
-- if anything has started to write them. The INR columns were never touched.
begin;
alter table public.deals drop constraint if exists chk_deals_value_fx;
alter table public.campaign_daily_metrics drop constraint if exists chk_cdm_spend_fx;
alter table public.payments drop constraint if exists chk_payments_currency;
alter table public.invoices drop constraint if exists chk_invoices_currency;
alter table public.deals drop column if exists value_original, drop column if exists value_currency, drop column if exists fx_rate_to_inr;
alter table public.campaign_daily_metrics drop column if exists spend_original, drop column if exists spend_currency, drop column if exists fx_rate_to_inr;
alter table public.invoices drop column if exists currency;
commit;
