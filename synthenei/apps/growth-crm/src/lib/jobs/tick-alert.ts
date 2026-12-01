// Email alert when the job tick is unhealthy (owner decision 1 Dec 2026: email first, Slack later).
// Runs after every tick and from the daily Vercel Cron watchdog. At most one email per cooldown, claimed in the database so
// parallel ticks cannot double-send. Needs ALERT_EMAIL plus the platform sender env (RESEND_API_KEY, EMAIL_FROM); without them it only logs.
import { platformEmailSender } from "@/lib/connectors/email/platform";
import { summarize } from "@/lib/obs/health";
import { probeQueues, probeTick, type ProbeClient } from "@/lib/obs/tick-probe";
import type { Logger } from "./registry";

type Env = Record<string, string | undefined>;
export const ALERT_COOLDOWN_S = 3600;
type Claim = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };

export type AlertOutcome = "healthy" | "cooldown" | "no_recipient" | "no_claim_support" | "sent" | "not_sent";

export async function checkTickAndAlert(client: ProbeClient, log: Logger, env: Env = process.env, send = platformEmailSender(env)): Promise<AlertOutcome> {
  const [queues, tick] = await Promise.all([probeQueues(client), probeTick(client)]);
  const report = summarize({ status: "ok" }, queues, tick);
  const problems = report.tick?.problems ?? [];
  if (problems.length === 0) return "healthy";
  const reason = problems.join(",");
  log.error("job tick unhealthy", { problems: reason });
  const to = (env.ALERT_EMAIL ?? "").trim();
  if (!to) return "no_recipient";
  const c = await (client as unknown as Claim).rpc("tick_alert_claim", { p_reason: reason, p_cooldown_s: ALERT_COOLDOWN_S });
  // Without the claim function (database before 0047) there is no safe de-duplication, so no email rather than one every 10 s.
  if (c.error) return "no_claim_support";
  if (c.data !== true) return "cooldown";
  const base = (env.APP_BASE_URL ?? "").replace(/\/+$/, "");
  const r = await send.send({
    to, dedupe: `tick:${reason}:${Math.floor(Date.now() / (ALERT_COOLDOWN_S * 1000))}`,
    subject: "Growth CRM: background jobs need attention",
    text: `The job tick reports: ${problems.join(", ")}.\n\nQueues: ${JSON.stringify(queues.oldest_message_age_s ?? {})} (oldest message age in seconds).\nLast job run: ${tick.last_job_run_age_s ?? "never"} s ago. Last tick call: ${tick.last_call_age_s ?? "never"} s ago.\n\n${base ? `Health: ${base}/api/health\n` : ""}Codes: skipped_no_url / skipped_no_secret = the database tick is not configured; tick_not_calling = pg_cron is not firing; no_recent_job_runs = messages are waiting but nothing is processing them; queue_stale = the oldest message is older than 5 minutes.`,
  });
  if (r.status !== "sent") { log.warn("tick alert not delivered", { status: r.status }); return "not_sent"; }
  return "sent";
}
