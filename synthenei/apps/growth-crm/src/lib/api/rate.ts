// Per-key and per-IP API rate limits on the shared store in src/lib/security/rate-limit.ts (database counter public.rate_limit_hit()
// across instances, local ceiling when the database cannot answer).
import { rateLimit, memoryStore, dbBackedStore, LIMITS, type RateLimitResult, type RateLimitStore, type RpcDb } from "../security/rate-limit";

export const DEFAULT_KEY_LIMIT = LIMITS.api;

export { dbBackedStore, type RpcDb };

const shared = dbBackedStore(memoryStore());

export function checkKeyRate(keyId: string, limit = DEFAULT_KEY_LIMIT.limit, opts: { store?: RateLimitStore; now?: number } = {}): Promise<RateLimitResult & { limit: number }> {
  return rateLimit("apikey", keyId, { limit, windowMs: DEFAULT_KEY_LIMIT.windowMs }, { store: opts.store ?? shared, now: opts.now }).then((r) => ({ ...r, limit }));
}

/** Per-IP ceiling checked before any key lookup. Shared across instances through the database, with the local bucket refusing a flood first. */
export const IP_LIMIT = { limit: 600, windowMs: 60_000 } as const;
const ipStore = dbBackedStore(memoryStore());
export function checkIpRate(ip: string, opts: { store?: RateLimitStore; now?: number } = {}): Promise<RateLimitResult & { limit: number }> {
  return rateLimit("apiip", ip, IP_LIMIT, { store: opts.store ?? ipStore, now: opts.now }).then((r) => ({ ...r, limit: IP_LIMIT.limit }));
}

export function rateHeaders(r: RateLimitResult & { limit: number }, now = Date.now()): Record<string, string> {
  return {
    "RateLimit-Policy": `${r.limit};w=${Math.round(DEFAULT_KEY_LIMIT.windowMs / 1000)}`,
    "RateLimit-Limit": String(r.limit), "RateLimit-Remaining": String(r.remaining), "RateLimit-Reset": String(r.retryAfterSec),
    ...(r.ok ? {} : { "Retry-After": String(r.retryAfterSec) }),
    "x-ratelimit-reset-at": String(Math.floor(now / 1000) + r.retryAfterSec),
  };
}
