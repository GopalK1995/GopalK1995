-- Rollback of 0046_lead_intake_hardening (AUD-151). Re-opens submit_lead to anon/authenticated exactly as 0032 left it.
-- The ON CONFLICT body and the non-raising per-email limit are safe to keep; to restore the 0032 body verbatim, re-run section 4 of
-- 20261201025410_0032_consent_evidence_dsr_workflow.sql (create or replace function public.submit_lead ...).
grant execute on function public.submit_lead(text, text, text, text, text, text, text, text, text, boolean, boolean, boolean, text, jsonb, jsonb, text, text, text, text, text) to anon, authenticated;
