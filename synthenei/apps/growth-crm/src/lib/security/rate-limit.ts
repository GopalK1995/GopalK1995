// Rate limiter (AUD-113). The default store is DB-backed: every instance increments the shared public.rate_limits counter through
// rate_limit_hit() (service role only since migration 0025), so a burst spread across instances is limited as one. A per-instance
// in-memory bucket always runs alongside it as the local ceiling: when the database cannot answer (error, missing service key,
// migration not applied) the local verdict decides, so the limiter fails closed after that ceiling instead of opening.
// With no database configured (demo) the local bucket alone applies.

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSec: number };
export type RateLimitStore = { hit(key: string, limit: number, windowMs: number, now: number): Promise<RateLimitResult> | RateLimitResult };

export function memoryStore(): RateLimitStore & { reset(): void } {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return {
    hit(key, limit, windowMs, now) {
      let b = buckets.get(key);
      if (!b || b.resetAt <= now) { b = { count: 0, resetAt: now + windowMs }; buckets.set(key, b); }
      b.count += 1;
      if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
      return { ok: b.count <= limit, remaining: Math.max(0, limit - b.count), retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
    },
    reset: () => buckets.clear(),
  };
}

export interface RpcDb { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }

let lastWarn = 0;
function warnDegraded(why: string, now: number) {
  if (now - lastWarn < 60_000) return; // one line a minute, never a log flood while the database is down
  lastWarn = now;
  console.warn(`[rate-limit] shared counter unavailable (${why}); enforcing the local per-instance limit`);
}

async function defaultDb(): Promise<RpcDb> {
  const { serviceDb } = await import("../db/service");
  return serviceDb() as unknown as RpcDb;
}

/**
 * Shared counter with a local ceiling. The local bucket counts every hit; when it is already over the limit the request is
 * refused without a database round trip (so a flood cannot hammer the database). Otherwise the shared verdict wins, and a
 * database failure falls back to the local verdict (fail closed after the ceiling, never open).
 */
export function dbBackedStore(local: RateLimitStore, getDb?: () => RpcDb | Promise<RpcDb>, enabled?: () => boolean): RateLimitStore {
  const on = enabled ?? (getDb ? () => true : dbConfigured);
  const db = getDb ?? defaultDb;
  return {
    async hit(key, limit, windowMs, now) {
      const mem = await local.hit(key, limit, windowMs, now);
      if (!mem.ok || !on()) return mem;
      try {
        const { data, error } = await (await db()).rpc("rate_limit_hit", { p_bucket: key.slice(0, 200), p_limit: limit, p_window_s: Math.max(1, Math.round(windowMs / 1000)) });
        if (!error && typeof data === "boolean") return data ? mem : { ok: false, remaining: 0, retryAfterSec: Math.max(mem.retryAfterSec, 1) };
        warnDegraded(error ? "rpc error" : "unexpected reply", now);
      } catch (e) { warnDegraded(e instanceof Error ? e.message : "error", now); }
      return mem;
    },
  };
}

function dbConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

const defaultStore = dbBackedStore(memoryStore());

export const LIMITS = {
  login: { limit: 10, windowMs: 60_000 },
  passwordReset: { limit: 5, windowMs: 15 * 60_000 },
  invite: { limit: 20, windowMs: 60 * 60_000 },
  api: { limit: 120, windowMs: 60_000 },
  /** Wrong-code ceiling per TOTP factor (not per IP or session): the 6th attempt in the window is locked. */
  totp: { limit: 5, windowMs: 15 * 60_000 },
  webhookInbound: { limit: 300, windowMs: 60_000 },
} as const;

export async function rateLimit(
  scope: string, id: string, cfg: { limit: number; windowMs: number },
  opts: { store?: RateLimitStore; now?: number } = {},
): Promise<RateLimitResult> {
  return (opts.store ?? defaultStore).hit(`${scope}:${id}`, cfg.limit, cfg.windowMs, opts.now ?? Date.now());
}

export function rateLimitHeaders(r: RateLimitResult): Record<string, string> {
  return r.ok ? {} : { "Retry-After": String(r.retryAfterSec) };
}

/** Best-effort client key from proxy headers. */
export function clientKey(h: { get(name: string): string | null }): string {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
