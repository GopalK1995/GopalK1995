// Shape of the browser reports sent to /api/rum: slow navigations and page-boundary errors. No names, no query strings,
// record ids replaced. Pure, so both sides and the tests share it.
export const SLOW_MS = 3000;
export const STALL_MS = 20000;
export const MAX_BODY = 2000;

export const cleanPath = (p: string): string =>
  p.split(/[?#]/)[0].replace(/^https?:\/\/[^/]+/, "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ":id").replace(/\/(g|unsubscribe|verify)\/[^/]+/g, "/$1/:token").slice(0, 120);

export interface ResourceTiming { name: string; startTime: number; duration: number; requestStart: number; responseStart: number }
/** The three slowest requests since `since`: total ms and time to first byte (server plus network). */
export function slowest(entries: readonly ResourceTiming[], since: number) {
  return entries.filter((e) => e.startTime >= since).sort((a, b) => b.duration - a.duration).slice(0, 3)
    .map((e) => ({ path: cleanPath(e.name), ms: Math.round(e.duration), ttfb: e.responseStart > 0 ? Math.round(e.responseStart - e.requestStart) : null, at: Math.round(e.startTime - since) }));
}

const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : undefined);

/** Keep only known fields, bounded. Null when the body is not a report. */
export function parseReport(raw: string): Record<string, unknown> | null {
  if (raw.length > MAX_BODY) return null;
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw) as Record<string, unknown>; } catch { return null; }
  if (!b || (b.t !== "nav" && b.t !== "error")) return null;
  if (b.t === "error") return { t: "error", id: str(b.id, 40), name: str(b.name, 60), message: str(b.message, 200), path: cleanPath(str(b.path, 300) ?? "") };
  const list = Array.isArray(b.slowest) ? (b.slowest as Record<string, unknown>[]).slice(0, 3) : [];
  return { t: "nav", from: cleanPath(str(b.from, 300) ?? ""), to: cleanPath(str(b.to, 300) ?? ""), ms: num(b.ms), stalled: b.stalled === true, hidden: b.hidden === true, requests: num(b.requests),
    slowest: list.map((x) => ({ path: cleanPath(str(x?.path, 300) ?? ""), ms: num(x?.ms), ttfb: num(x?.ttfb), at: num(x?.at) })) };
}

/** Fire and forget; never throws. */
export function sendReport(body: Record<string, unknown>): void {
  try { navigator.sendBeacon?.("/api/rum", JSON.stringify(body)); } catch { /* reporting must never break the page */ }
}
