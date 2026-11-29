// AUD-070 (SEC-032/033): Origin validation for state-changing requests and a constant redirect base.
// Pure and edge-safe. Next 15 only warns when a Server Action POST has no Origin header; this closes that gap.

/** Methods that never change state: no Origin needed. */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const hostOf = (v: string | null | undefined): string | null => {
  if (!v) return null;
  try { return new URL(v.includes("://") ? v : `https://${v}`).host.toLowerCase(); } catch { return null; }
};

export interface OriginCheckInput {
  method: string;
  /** Origin request header, if any. */
  origin: string | null;
  /** Host the request was addressed to (Host header) and, behind a proxy, x-forwarded-host. */
  host: string | null;
  forwardedHost?: string | null;
  /** APP_BASE_URL: its host is always trusted. */
  appBaseUrl?: string | null;
  /** Additional trusted hosts (e.g. a custom domain list). */
  extraHosts?: readonly string[];
}

/**
 * True when a request may proceed. Safe methods always pass. For state-changing methods the Origin header is
 * REQUIRED and its host must equal the request host, the forwarded host or the APP_BASE_URL host.
 * "null" (opaque origins, sandboxed iframes) and malformed values are rejected.
 */
export function originAllowed(i: OriginCheckInput): boolean {
  if (SAFE_METHODS.has(i.method.toUpperCase())) return true;
  if (!i.origin || i.origin === "null") return false;
  const o = hostOf(i.origin);
  if (!o) return false;
  const trusted = [i.host, i.forwardedHost, i.appBaseUrl, ...(i.extraHosts ?? [])].map(hostOf).filter((x): x is string => !!x);
  return trusted.includes(o);
}

/**
 * Base URL for links sent by email (password reset, invitations). Taken from configuration, never from request
 * headers. Returns null when nothing safe is configured: the caller then omits redirectTo and Supabase falls back to its
 * own Site URL setting. Outside production, a localhost request host is accepted for local development only.
 */
export function authRedirectBase(env: { APP_BASE_URL?: string; NODE_ENV?: string }, requestHost?: string | null): string | null {
  const raw = (env.APP_BASE_URL ?? "").trim();
  if (raw) {
    try {
      const u = new URL(raw);
      const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
      if (u.protocol === "https:" || (local && u.protocol === "http:")) return u.origin;
    } catch { /* fall through */ }
    return null;
  }
  if (env.NODE_ENV !== "production" && requestHost) {
    const h = hostOf(requestHost);
    if (h && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h)) return `http://${h}`;
  }
  return null;
}
