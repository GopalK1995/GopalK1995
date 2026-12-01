// Per-factor TOTP attempt counter (AUD-113, SEC-029). Keyed by the factor id, not the IP or the session, so rotating addresses or
// restarting the sign-in does not reset it. Uses the shared database counter through the service role (the factor id is hashed);
// when the database cannot answer a per-instance counter with the same limit decides, so the lock fails closed.
import { createHash } from "node:crypto";
import { LIMITS, memoryStore, rateLimit, dbBackedStore, type RateLimitStore } from "../security/rate-limit";

const store = dbBackedStore(memoryStore());

/** True when this attempt may go ahead; false when the factor is locked (6th attempt inside the window). */
export async function totpAttemptAllowed(factorId: string, opts: { store?: RateLimitStore; now?: number } = {}): Promise<boolean> {
  const id = createHash("sha256").update(factorId).digest("hex").slice(0, 40);
  return (await rateLimit("totp", id, LIMITS.totp, { store: opts.store ?? store, now: opts.now })).ok;
}
