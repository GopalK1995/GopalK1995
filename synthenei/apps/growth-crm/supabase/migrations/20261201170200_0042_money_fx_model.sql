-- 0042 money_fx_model (AUD-086 / BE-046). NOT applied by the agent that wrote it; the owner applies it. EXPAND step only.
--
-- Decision recorded in docs/DATA-MODEL-POLICY.md (proposed, owner to confirm): money is stored as the ORIGINAL amount + ISO-4217
-- currency + the rate used to derive INR, so a rate change can restate history and nothing is lossy. The existing INR columns
-- (deals.value_inr numeric rupees, campaign_daily_metrics.spend_inr numeric, invoices/payments *_paise bigint) are NOT touched, renamed or
-- retyped here: that is the CONTRACT step and needs app changes (connectors google/ads/report.ts and meta-ads/insights.ts own the FX rate today).
-- Added (all nullable or defaulted, so no writer breaks, no rewrite of existing rows):
--   invoices.currency            text not null default 'INR' (invoices had no currency column; payments has one)
--   payments.currency            + format CHECK (^[A-Z]{3}$)
--   campaign_daily_metrics.spend_original / spend_currency / fx_rate_to_inr
--   deals.value_original / value_currency / fx_rate_to_inr
-- Triplet rule: the three columns are all null or all set; rate > 0; amount >= 0; currency is three capital letters.
-- Live data when written (SELECT, 1 Dec 2026): invoices 0 rows, payments 0 rows, campaign_daily_metrics 0 rows, deals 0 rows.
-- Idempotent. Rollback: supabase/rollback/0042_down.sql.
begin;

alter table public.invoices add column if not exists currency text not null default 'INR';
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.invoices'::regclass and conname = 'chk_invoices_currency') then
    alter table public.invoices add constraint chk_invoices_currency check (currency ~ '^[A-Z]{3}$');
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.payments'::regclass and conname = 'chk_payments_currency') then
    alter table public.payments add constraint chk_payments_currency check (currency ~ '^[A-Z]{3}$');
  end if;
end $$;

alter table public.campaign_daily_metrics
  add column if not exists spend_original numeric(18, 4),
  add column if not exists spend_currency text,
  add column if not exists fx_rate_to_inr numeric(18, 8);
alter table public.deals
  add column if not exists value_original numeric(18, 2),
  add column if not exists value_currency text,
  add column if not exists fx_rate_to_inr numeric(18, 8);

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.campaign_daily_metrics'::regclass and conname = 'chk_cdm_spend_fx') then
    alter table public.campaign_daily_metrics add constraint chk_cdm_spend_fx check (
      (spend_original is null) = (spend_currency is null) and (spend_currency is null) = (fx_rate_to_inr is null)
      and (spend_original is null or spend_original >= 0) and (fx_rate_to_inr is null or fx_rate_to_inr > 0)
      and (spend_currency is null or spend_currency ~ '^[A-Z]{3}$'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.deals'::regclass and conname = 'chk_deals_value_fx') then
    alter table public.deals add constraint chk_deals_value_fx check (
      (value_original is null) = (value_currency is null) and (value_currency is null) = (fx_rate_to_inr is null)
      and (value_original is null or value_original >= 0) and (fx_rate_to_inr is null or fx_rate_to_inr > 0)
      and (value_currency is null or value_currency ~ '^[A-Z]{3}$'));
  end if;
end $$;

comment on column public.invoices.currency is 'ISO-4217 currency of amount_paise / gst_paise (minor units). Default INR.';
comment on column public.campaign_daily_metrics.spend_original is 'Spend in the ad account currency (spend_currency); spend_inr = spend_original * fx_rate_to_inr when all three are set.';
comment on column public.deals.value_original is 'Deal value in value_currency; value_inr = value_original * fx_rate_to_inr when all three are set.';

commit;
