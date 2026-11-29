// AUD-070 (SEC-030): platform-admin session lifetime. Pure and edge-safe (used by middleware and Node alike).
// The cookie slides on activity (idle limit) but is also capped by an absolute lifetime measured from sign-in (`aiat`),
// and carries a server-side session id (`sid`) that /admin requests check against platform_admin_sessions.
import type { Session } from "./session";

/** Idle limit: a cookie not used for this long is dead. */
export const ADMIN_IDLE_MS = 30 * 60e3;
/** Absolute limit from the moment of sign-in, however active the session is. */
export const ADMIN_ABSOLUTE_MS = 8 * 3600e3;

export type AdminSessionState = "ok" | "idle" | "expired";

/**
 * Lifetime verdict for a platform-admin cookie. A cookie with no `aiat` (issued before this change) has no provable
 * start time and is treated as expired once, which forces one fresh sign-in after deploy.
 */
export function adminSessionState(s: Pick<Session, "iat" | "aiat">, now = Date.now()): AdminSessionState {
  if (typeof s.aiat !== "number" || !Number.isFinite(s.aiat)) return "expired";
  if (now - s.aiat > ADMIN_ABSOLUTE_MS || s.aiat > now + 60e3) return "expired";
  if (now - s.iat > ADMIN_IDLE_MS) return "idle";
  return "ok";
}

/** New random session id (Web Crypto: works in middleware and Node). */
export function newAdminSid(): string {
  return crypto.randomUUID();
}

/** Stamp a freshly authenticated admin session with its start time and server-side id. */
export function stampAdminSession(s: Session, now = Date.now()): Session {
  return s.platformAdmin ? { ...s, aiat: now, sid: newAdminSid() } : s;
}
