// Cloudflare Turnstile, server side (AUD-151). TURNSTILE_SECRET_KEY unset = CAPTCHA skipped (one warning), so the form never breaks.
// Mirrors apps/growth-crm/src/lib/security/turnstile.ts. Never put a key in code: the secret lives in this app's environment only.
let warned = false;
export type CaptchaResult = { ok: true; skipped?: boolean } | { ok: false; reason: "missing_token" | "rejected" | "unavailable" };

export async function verifyCaptcha(token: unknown, ip: string): Promise<CaptchaResult> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) {
    if (!warned) { warned = true; console.warn("[turnstile] TURNSTILE_SECRET_KEY is not set: lead form runs without CAPTCHA"); }
    return { ok: true, skipped: true };
  }
  const t = typeof token === "string" ? token.trim() : "";
  if (!t || t.length > 2048) return { ok: false, reason: "missing_token" };
  const body = new URLSearchParams({ secret, response: t });
  if (ip) body.set("remoteip", ip);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: ctl.signal, cache: "no-store" });
    if (!r.ok) return { ok: false, reason: "unavailable" };
    const j = (await r.json().catch(() => null)) as { success?: unknown } | null;
    return j && j.success === true ? { ok: true } : { ok: false, reason: "rejected" };
  } catch { return { ok: false, reason: "unavailable" }; }
  finally { clearTimeout(timer); }
}
