// PII scrubber for Sentry beforeSend, beforeSendTransaction and logs: strips emails, phone numbers and secret-bearing URL parts
// from strings, recursively. Edge-safe (no Node imports).
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?<![\w.])\+?\d[\d\s().-]{8,}\d(?![\w.])/g;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
// A date (2026-11-19, 19/11/2026, optionally with an hour) or a range of them is not a phone number (INTG-023).
const DATE_TOKEN = "\\d{4}-\\d{2}-\\d{2}(?:[ T]\\d{1,2})?|\\d{1,2}[-./]\\d{1,2}[-./]\\d{2,4}";
const DATE_TOKENS = new RegExp(DATE_TOKEN, "g");
const isDateRange = (m: string): boolean => m.replace(DATE_TOKENS, "").replace(/[\s.\-–]+/g, "") === "";
// Credentials carried in a query string or header text inside free text.
const SECRET_PARAM = /([?&;](?:k|key|token|code|secret|sig|signature|access_token|refresh_token|id_token|api_key|apikey|password|pass|state|otp|auth)=)[^&\s"'<>]+/gi;
const BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/g;

export function scrubString(s: string): string {
  const ids: string[] = [];
  // UUIDs (request and record ids) are not PII and their digit runs look like phone numbers: park them while scrubbing.
  const parked = s.replace(UUID, (m) => `\u0001${ids.push(m) - 1}\u0001`);
  const out = parked.replace(EMAIL, "[email]").replace(PHONE, (m) => (isDateRange(m) ? m : "[phone]"))
    .replace(SECRET_PARAM, "$1[redacted]").replace(BEARER, "$1 [redacted]");
  return out.replace(/\u0001(\d+)\u0001/g, (_, i: string) => ids[Number(i)] ?? "");
}

const SECRET_KEY = /^(email|phone|mobile|password|token|authorization|cookie|set-cookie|secret|api_?key|access_token|refresh_token)$/i;
const URL_KEY = /^(url|href|uri|referer|referrer|location|from|to)$/i;

/** Removes the query string and fragment from a URL (absolute or relative) and replaces token-like path segments. */
export function scrubUrl(u: string): string {
  const cut = u.search(/[?#]/);
  const base = cut === -1 ? u : u.slice(0, cut);
  const m = /^([a-z][a-z0-9+.-]*:\/\/[^/]*)?(.*)$/i.exec(base);
  const origin = m?.[1] ?? "", path = m?.[2] ?? base;
  let prev = "";
  const segs = path.split("/").map((seg) => {
    const hidden = /^(unsubscribe|verify|invite|invitations?|reset|confirm|share|magic|t|u)$/i.test(prev) && seg.length >= 8;
    const tokenLike = seg.length >= 24 && /^[A-Za-z0-9_-]+$/.test(seg) && !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(seg);
    prev = seg;
    return hidden || tokenLike ? ":token" : seg;
  });
  return scrubString(origin + segs.join("/"));
}

export function scrub<T>(v: T, depth = 0): T {
  if (depth > 8) return v;
  if (typeof v === "string") return scrubString(v) as T;
  if (Array.isArray(v)) return v.map((x) => scrub(x, depth + 1)) as T;
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      out[k] = SECRET_KEY.test(k) ? "[redacted]" : typeof x === "string" && URL_KEY.test(k) && /[/?#]/.test(x) ? scrubUrl(x) : scrub(x, depth + 1);
    }
    return out as T;
  }
  return v;
}

function scrubUrlFields(o: unknown): void {
  if (!o || typeof o !== "object") return;
  const r = o as Record<string, unknown>;
  if (typeof r.url === "string") r.url = scrubUrl(r.url);
  if (typeof r.query_string !== "undefined") delete r.query_string;
}

/** Sentry beforeSend and beforeSendTransaction: scrub the event, drop user identity, cookies/headers/body, and query strings from every URL it carries. */
export function sentryBeforeSend<E extends object>(event: E): E {
  const e = scrub(event) as Record<string, unknown>;
  delete e.user;
  const req = e.request as Record<string, unknown> | undefined;
  if (req) { delete req.cookies; delete req.headers; delete req.data; scrubUrlFields(req); }
  if (typeof e.transaction === "string" && /[/?#]/.test(e.transaction)) e.transaction = scrubUrl(e.transaction);
  const crumbs = e.breadcrumbs as { values?: unknown[] } | unknown[] | undefined;
  for (const b of (Array.isArray(crumbs) ? crumbs : crumbs?.values) ?? []) scrubUrlFields((b as { data?: unknown })?.data);
  return e as E;
}
