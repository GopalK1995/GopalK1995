-- 0034 ai_usage_reserve (AUD-072; SEC-045). Reserve AI budget atomically BEFORE the provider call, settle after.
-- NOT applied by the agent that wrote it. Idempotent.
--
-- Problem: the gateway read ai_cap_status(), called the model, and only then inserted its ai_usage row, so N parallel requests all saw the
-- same pre-call usage and a burst could spend a multiple of the cap. Now:
--   ai_usage_reserve()  takes a per-tenant advisory lock, evaluates the SAME caps as ai_cap_status() PLUS the estimated tokens of this call,
--                       and inserts a 'pending' ai_usage row (estimated tokens) in the same transaction. Two reservations for one tenant
--                       can never interleave between the check and the insert, so concurrent callers cannot overshoot a cap.
--   ai_usage_settle()   replaces the estimate with the real tokens, cost and latency and marks the row 'settled'.
--   ai_usage_refund()   deletes a still-pending row of the caller (only for a failure BEFORE the vendor was called; a failed vendor call is
--                       settled with 0 tokens so it still counts as a call, as before).
-- ai_cap_status() is untouched: it counts every ai_usage row (pending included), so pending reservations count against the caps at once,
-- for the pre-check, the UI and the next reservation. A worker that dies between reserve and settle leaves a 'pending' row that keeps
-- counting its estimate (conservative on purpose: it may have spent it); ai_usage_expire_pending() below settles those to 0 tokens after an
-- hour (call it from the existing maintenance job or by hand; nothing schedules it here).
--
-- ai_usage stays append-only for clients: no update/delete grant is added; only these SECURITY DEFINER functions touch pending rows.
-- Authorisation mirrors the RLS insert policy: caller must hold ai.use (own) in the workspace, the workspace must belong to the tenant, the
-- principal must be the caller, kind user or agent. service_role (no auth.uid()) is trusted for tenant/workspace consistency only.
--
-- ROLLBACK (manual): drop function public.ai_usage_expire_pending(); drop function public.ai_usage_refund(bigint, timestamptz);
--   drop function public.ai_usage_settle(bigint, timestamptz, int, int, bigint, int);
--   drop function public.ai_usage_reserve(uuid, uuid, uuid, text, text, text, text, int, int);
--   drop index public.ai_usage_pending_at; alter table public.ai_usage drop column status;
--   (settle or expire pending rows first if any exist; they would otherwise be counted as settled estimates).
--   The app code tolerates the absence of these functions (it falls back to insert-after-call), so rolling the SQL back needs no app change.

alter table public.ai_usage add column if not exists status text not null default 'settled' check (status in ('pending', 'settled'));
create index if not exists ai_usage_pending_at on public.ai_usage (at) where status = 'pending';

create or replace function public.ai_usage_reserve(
  p_tenant uuid, p_workspace uuid, p_user uuid, p_kind text, p_feature text, p_provider text, p_model text, p_est_in int, p_est_out int
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  p public.ai_policies;
  v_plan_calls bigint;
  v_m0 timestamptz := (date_trunc('month', now() at time zone 'Asia/Kolkata')) at time zone 'Asia/Kolkata';
  v_d0 timestamptz := (date_trunc('day', now() at time zone 'Asia/Kolkata')) at time zone 'Asia/Kolkata';
  v_calls bigint; v_tokens bigint; v_ucalls bigint; v_reason text;
  v_est bigint := greatest(coalesce(p_est_in, 0), 0)::bigint + greatest(coalesce(p_est_out, 0), 0)::bigint;
  v_id bigint; v_at timestamptz;
begin
  if p_kind not in ('user', 'agent') then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.workspaces w where w.id = p_workspace and w.tenant_id = p_tenant) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_uid is not null and (p_user is distinct from v_uid or not (p_workspace in (select authz.ws_with('ai.use', 'own')))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- one reservation at a time per tenant; released at commit, so the check and the insert below are one atomic step
  perform pg_advisory_xact_lock(hashtextextended('ai_budget:' || p_tenant::text, 0));

  select * into p from public.ai_policies x where x.tenant_id = p_tenant;
  select nullif(pl.limits ->> 'ai_calls', '')::bigint into v_plan_calls
    from public.tenant_subscriptions s join public.plans pl on pl.id = s.plan_id where s.tenant_id = p_tenant;
  select count(*), coalesce(sum(u.input_tokens + u.output_tokens), 0) into v_calls, v_tokens
    from public.ai_usage u where u.tenant_id = p_tenant and u.at >= v_m0;
  select count(*) into v_ucalls from public.ai_usage u
   where u.tenant_id = p_tenant and u.principal_id = p_user and u.at >= v_d0;
  v_reason := case
    when p.monthly_call_cap is not null and v_calls >= p.monthly_call_cap then 'monthly_calls'
    when v_plan_calls is not null and v_calls >= v_plan_calls then 'plan_calls'
    when p.monthly_token_cap is not null and v_tokens + v_est > p.monthly_token_cap then 'monthly_tokens'
    when p.per_user_daily_cap is not null and p_user is not null and v_ucalls >= p.per_user_daily_cap then 'user_daily'
    else null end;
  if v_reason is not null then
    return jsonb_build_object('allowed', false, 'reason', v_reason);
  end if;
  insert into public.ai_usage (tenant_id, workspace_id, principal_kind, principal_id, feature, provider, model, input_tokens, output_tokens, status)
  values (p_tenant, p_workspace, p_kind, p_user, p_feature, p_provider, p_model, greatest(coalesce(p_est_in, 0), 0), greatest(coalesce(p_est_out, 0), 0), 'pending')
  returning id, at into v_id, v_at;
  return jsonb_build_object('allowed', true, 'id', v_id, 'at', v_at);
end $$;
revoke all on function public.ai_usage_reserve(uuid, uuid, uuid, text, text, text, text, int, int) from public, anon;
grant execute on function public.ai_usage_reserve(uuid, uuid, uuid, text, text, text, text, int, int) to authenticated, service_role;

create or replace function public.ai_usage_settle(p_id bigint, p_at timestamptz, p_in int, p_out int, p_cost bigint, p_latency int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); n int;
begin
  update public.ai_usage u
     set input_tokens = greatest(coalesce(p_in, 0), 0), output_tokens = greatest(coalesce(p_out, 0), 0),
         cost_micro_usd = greatest(coalesce(p_cost, 0), 0), latency_ms = case when p_latency is null then null else greatest(p_latency, 0) end, status = 'settled'
   where u.id = p_id and u.at = p_at and u.status = 'pending' and (v_uid is null or u.principal_id = v_uid);
  get diagnostics n = row_count;
  return n = 1;   -- false = nothing pending matched (already settled, expired, or not the caller's): the gateway treats it as "not recorded"
end $$;
revoke all on function public.ai_usage_settle(bigint, timestamptz, int, int, bigint, int) from public, anon;
grant execute on function public.ai_usage_settle(bigint, timestamptz, int, int, bigint, int) to authenticated, service_role;

create or replace function public.ai_usage_refund(p_id bigint, p_at timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); n int;
begin
  delete from public.ai_usage u where u.id = p_id and u.at = p_at and u.status = 'pending' and (v_uid is null or u.principal_id = v_uid);
  get diagnostics n = row_count;
  return n = 1;
end $$;
revoke all on function public.ai_usage_refund(bigint, timestamptz) from public, anon;
grant execute on function public.ai_usage_refund(bigint, timestamptz) to authenticated, service_role;

-- Reservations whose worker died: settle to 0 tokens (still one call) after an hour so they stop holding token budget. service_role only.
create or replace function public.ai_usage_expire_pending() returns bigint
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  update public.ai_usage set input_tokens = 0, output_tokens = 0, status = 'settled' where status = 'pending' and at < now() - interval '1 hour';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.ai_usage_expire_pending() from public, anon, authenticated;
grant execute on function public.ai_usage_expire_pending() to service_role;
