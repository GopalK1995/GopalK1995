// Health aggregation, pure so it can be unit tested. The queue and tick parts are tolerant until migrations 0014 / 0047 are applied.
export type Check = { status: "ok" | "skipped" | "error"; detail?: string; ms?: number };
export type QueueCheck = Check & {
  oldest_message_age_s?: Record<string, number>;
  /** Waiting messages per queue (dead-letter queues included, they never count towards the backlog). */
  depth?: Record<string, number>;
  failed_jobs_1h?: number | null;
};
/** Liveness of the job tick. Ages are seconds; null means "never" or "unknown". */
export type TickCheck = Check & {
  last_job_run_age_s?: number | null;
  last_call_age_s?: number | null;
  last_skip_reason?: string | null;
  last_skip_age_s?: number | null;
  configured?: boolean;
  /** Why the tick is considered unhealthy (machine codes, safe to expose). */
  problems?: string[];
};
export type HealthReport = { status: "ok" | "degraded" | "down"; time: string; db: Check; queues: QueueCheck; tick?: TickCheck };

/** A message waiting longer than this means nothing is draining the queue. */
export const QUEUE_STALE_S = 300;
/** No job_runs for this long while messages are waiting means the tick is not running. */
export const JOB_RUN_STALE_S = 300;

const isDlq = (name: string) => name.endsWith("_dlq");
const live = (m: Record<string, number> | undefined): number[] => Object.entries(m ?? {}).filter(([k]) => !isDlq(k)).map(([, v]) => Number(v) || 0);

/** Problems found in the queue and tick signals (empty when healthy). Used by /api/health and by the tick alert. */
export function tickProblems(queues: QueueCheck, tick?: TickCheck): string[] {
  const out: string[] = [];
  if (queues.status === "error") out.push("queue_stats_failed");
  const oldest = Math.max(0, ...live(queues.oldest_message_age_s));
  const backlog = live(queues.depth).reduce((a, b) => a + b, 0);
  if (oldest > QUEUE_STALE_S) out.push("queue_stale");
  if (tick && tick.status === "ok") {
    if (tick.last_skip_reason && (tick.last_skip_age_s ?? Infinity) < 300) out.push(tick.last_skip_reason);
    if (tick.configured === false && !tick.last_skip_reason) out.push("tick_not_configured");
    if (tick.last_call_age_s != null && tick.last_call_age_s > JOB_RUN_STALE_S) out.push("tick_not_calling");
    if (backlog > 0 && (tick.last_job_run_age_s == null || tick.last_job_run_age_s > JOB_RUN_STALE_S)) out.push("no_recent_job_runs");
  } else if (queues.status === "ok" && tick?.last_job_run_age_s != null && tick.last_job_run_age_s > JOB_RUN_STALE_S && backlog > 0) {
    // Old database (no tick_health yet): the direct job_runs read still proves a stalled drain.
    out.push("no_recent_job_runs");
  }
  return out;
}

export function summarize(db: Check, queues: QueueCheck, tick?: TickCheck, time = new Date().toISOString()): HealthReport {
  const problems = tickProblems(queues, tick);
  const status = db.status === "error" ? "down" : problems.length > 0 ? "degraded" : "ok";
  const t = tick ? { ...tick, problems } : undefined;
  return t ? { status, time, db, queues, tick: t } : { status, time, db, queues };
}
