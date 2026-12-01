// Browser side of visitor tracking (AUD-117). The rule: nothing is generated, stored or sent before the visitor says yes.
//   - No anon_id exists until grant(): a visitor who has not answered the banner (or said no) has no id and sends no request.
//   - grant() asks the server to record the grant FIRST; the id is only kept, and events only flow, once the server answered ok.
//   - withdraw() tells the server, then forgets the id locally, even when the request fails (the visitor's choice wins on the device).
// The caller passes storage and fetch so the module is testable and never touches window by itself.
import { ANON_ID_RE } from "./visitor-tracking";

export interface TrackerStorage { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface TrackerOptions {
  workspace: string;
  /** Base URL of the CRM, e.g. https://crm.example.com ; routes are /api/public/consent and /api/public/track. */
  baseUrl: string;
  storage: TrackerStorage;
  fetch: typeof fetch;
  noticeVersion?: string;
  newId?: () => string;
}
const KEY = "synthan_aid";

function randomId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, "");
  const a = new Uint8Array(16);
  c?.getRandomValues?.(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function createTracker(o: TrackerOptions) {
  const post = (path: string, body: Record<string, unknown>) =>
    o.fetch(`${o.baseUrl.replace(/\/$/, "")}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workspace: o.workspace, ...body }), keepalive: true });
  const read = (): string | null => {
    try { const v = o.storage.getItem(KEY); return v && ANON_ID_RE.test(v) ? v : null; } catch { return null; }
  };
  return {
    /** The stored id, present only after a recorded grant. */
    id: read,
    async grant(): Promise<boolean> {
      const id = read() ?? (o.newId ?? randomId)();
      if (!ANON_ID_RE.test(id)) return false;
      try {
        const r = await post("/api/public/consent", { anon_id: id, granted: true, notice_version: o.noticeVersion ?? "v1" });
        if (!r.ok) return false;
        o.storage.setItem(KEY, id);
        return true;
      } catch { return false; }
    },
    async withdraw(): Promise<void> {
      const id = read();
      try { o.storage.removeItem(KEY); } catch { /* storage blocked: nothing was kept */ }
      if (!id) return;
      try { await post("/api/public/consent", { anon_id: id, granted: false }); } catch { /* the server also drops unlinked events on its own cleanup */ }
    },
    /** Sends one event, or nothing when there is no recorded grant. Returns whether a request was made. */
    async track(event: string, extra: { path?: string; utm?: Record<string, string> } = {}): Promise<boolean> {
      const id = read();
      if (!id) return false;
      try { await post("/api/public/track", { anon_id: id, event, ...extra }); return true; } catch { return false; }
    },
  };
}
