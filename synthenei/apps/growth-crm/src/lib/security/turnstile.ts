// Cloudflare Turnstile server-side verification (AUD-151). Pure fetch, no secrets in code.
//   NEXT_PUBLIC_TURNSTILE_SITE_KEY  public, rendered by the form (the widget lives on the landing page, not in this app)
//   TURNSTILE_SECRET_KEY            server only. NOT SET = the CAPTCHA is skipped (one warning per process) so a deploy without the key never
//                                   breaks the form; the per-IP throttle still applies.
// Fail-closed once the secret is set: a missing token, a rejected token or an unreachable verifier all refuse the submission.

export const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileResult =
  | { ok: true; skipped?: boolean }
  | { ok: false; reason: "missing_token" | "rejected" | "unavailable" };

let warned = false;
/** Test hook: lets a test see the one-time warning again. */
export function resetTurnstileWarning() { warned = false; }

export interface TurnstileOpts {
  secret?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** Receives the one-time "not configured" warning (default console.warn). */
  warn?: (msg: string) => void;
}

export async function verifyTurnstile(token: unknown, ip: string | null | undefined, opts: TurnstileOpts = {}): Promise<TurnstileResult> {
  const secret = (opts.secret ?? process.env.TURNSTILE_SECRET_KEY ?? "").trim();
  if (!secret) {
    if (!warned) { warned = true; (opts.warn ?? console.warn)("[turnstile] TURNSTILE_SECRET_KEY is not set: lead intake runs without CAPTCHA (per-IP limits still apply)"); }
    return { ok: true, skipped: true };
  }
  const t = typeof token === "string" ? token.trim() : "";
  if (!t || t.length > 2048) return { ok: false, reason: "missing_token" };
  const body = new URLSearchParams({ secret, response: t });
  if (ip && ip !== "unknown") body.set("remoteip", ip);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 4000);
  try {
    const r = await (opts.fetchImpl ?? fetch)(TURNSTILE_VERIFY_URL, { method: "POST", body, signal: ctl.signal, cache: "no-store" });
    if (!r.ok) return { ok: false, reason: "unavailable" };
    const j = (await r.json().catch(() => null)) as { success?: unknown } | null;
    return j && j.success === true ? { ok: true } : { ok: false, reason: "rejected" };
  } catch { return { ok: false, reason: "unavailable" }; }
  finally { clearTimeout(timer); }
}
