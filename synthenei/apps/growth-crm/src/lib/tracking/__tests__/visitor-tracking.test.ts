import { describe, expect, it, vi } from "vitest";
import { handleConsent, handleTrack, trackingCors, type TrackingDeps } from "../visitor-tracking";
import { createTracker, type TrackerStorage } from "../client";
import { memoryStore, rateLimit } from "../../security/rate-limit";

const ID = "abcdef0123456789";
function deps(over: Partial<TrackingDeps> = {}) {
  const store = memoryStore();
  const rpc = vi.fn(async (_fn: string, _args: Record<string, unknown>) => ({ error: null as { code?: string } | null }));
  const publicRpc = vi.fn(async (_fn: string, _args: Record<string, unknown>) => ({ error: null as { code?: string } | null }));
  const d: TrackingDeps = { rpc, publicRpc, limit: (sc, id, cfg) => rateLimit(sc, id, cfg, { store, now: 0 }), evidenceSecret: "s", log: () => undefined, ...over };
  return { d, rpc, publicRpc };
}
const req = (body: unknown, ip = "1.2.3.4") => ({ body, ip, userAgent: "Mozilla/5.0 Windows NT", defaultWorkspace: undefined });

describe("handleConsent", () => {
  it("records a grant with evidence and never the raw address", async () => {
    const { d, rpc } = deps();
    const r = await handleConsent(req({ workspace: "ws", anon_id: ID, granted: true }), d);
    expect(r.status).toBe(200);
    const args = rpc.mock.calls[0][1];
    expect(args).toMatchObject({ p_workspace: "ws", p_anon_id: ID, p_granted: true, p_ua_class: "desktop" });
    expect(String(args.p_ip_hash)).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(args)).not.toContain("1.2.3.4");
  });
  it("records a withdrawal", async () => {
    const { d, rpc } = deps();
    expect((await handleConsent(req({ workspace: "ws", anon_id: ID, granted: false }), d)).status).toBe(200);
    expect(rpc.mock.calls[0][1].p_granted).toBe(false);
  });
  it("never infers consent: a missing or non-boolean answer is refused and nothing is written", async () => {
    const { d, rpc } = deps();
    for (const granted of [undefined, "true", 1, null]) expect((await handleConsent(req({ workspace: "ws", anon_id: ID, granted }), d)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("refuses a malformed anon_id", async () => {
    const { d, rpc } = deps();
    expect((await handleConsent(req({ workspace: "ws", anon_id: "short", granted: true }), d)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("answers 503 when the grant cannot be stored (migration 0048 not applied)", async () => {
    const { d } = deps({ rpc: vi.fn(async () => ({ error: { code: "PGRST202" } })) });
    expect((await handleConsent(req({ workspace: "ws", anon_id: ID, granted: true }), d)).status).toBe(503);
  });
});

describe("handleTrack", () => {
  it("passes a valid event to track_event through the public client", async () => {
    const { d, publicRpc, rpc } = deps();
    const r = await handleTrack(req({ workspace: "ws", anon_id: ID, event: "page_view", path: "/pricing", utm: { utm_source: "linkedin", junk: "x" } }), d);
    expect(r.status).toBe(204);
    expect(rpc).not.toHaveBeenCalled();
    expect(publicRpc).toHaveBeenCalledWith("track_event", expect.objectContaining({ p_anon_id: ID, p_event_name: "page_view", p_path: "/pricing", p_utm: { source: "linkedin" } }));
  });
  it("answers 403 when the database says there is no recorded grant", async () => {
    const { d } = deps({ publicRpc: vi.fn(async () => ({ error: { code: "42501" } })) });
    const r = await handleTrack(req({ workspace: "ws", anon_id: ID, event: "page_view" }), d);
    expect(r.status).toBe(403);
  });
  it("refuses unknown events and bad ids before any database call", async () => {
    const { d, publicRpc } = deps();
    expect((await handleTrack(req({ workspace: "ws", anon_id: ID, event: "form_submit" }), d)).status).toBe(400);
    expect((await handleTrack(req({ workspace: "ws", anon_id: "x", event: "page_view" }), d)).status).toBe(400);
    expect(publicRpc).not.toHaveBeenCalled();
  });
  it("rate limits per address", async () => {
    const { d } = deps();
    let last = 0;
    for (let i = 0; i < 125; i++) last = (await handleTrack(req({ workspace: "ws", anon_id: ID, event: "page_view" }), d)).status;
    expect(last).toBe(429);
  });
});

describe("trackingCors", () => {
  it("echoes only listed origins", () => {
    expect(trackingCors("https://a.test", "https://a.test, https://b.test")["access-control-allow-origin"]).toBe("https://a.test");
    expect(trackingCors("https://evil.test", "https://a.test")["access-control-allow-origin"]).toBeUndefined();
  });
});

function mem(): TrackerStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
describe("client tracker (consent first)", () => {
  const mk = (ok = true) => {
    const storage = mem();
    const f = vi.fn(async (_u: string, _i?: unknown) => ({ ok }) as Response);
    return { storage, f, t: createTracker({ workspace: "ws", baseUrl: "https://crm.test/", storage, fetch: f as unknown as typeof fetch, newId: () => ID }) };
  };
  it("sends nothing and stores nothing before consent", async () => {
    const { t, f, storage } = mk();
    expect(await t.track("page_view")).toBe(false);
    expect(f).not.toHaveBeenCalled();
    expect(storage.data.size).toBe(0);
  });
  it("keeps the id only after the server recorded the grant, then tracks", async () => {
    const { t, f, storage } = mk();
    expect(await t.grant()).toBe(true);
    expect(f.mock.calls[0][0]).toBe("https://crm.test/api/public/consent");
    expect(storage.data.get("synthan_aid")).toBe(ID);
    expect(await t.track("cta_click", { path: "/" })).toBe(true);
    expect(f.mock.calls[1][0]).toBe("https://crm.test/api/public/track");
  });
  it("keeps no id when the server refuses the grant, so tracking stays off", async () => {
    const { t, f, storage } = mk(false);
    expect(await t.grant()).toBe(false);
    expect(storage.data.size).toBe(0);
    expect(await t.track("page_view")).toBe(false);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("withdraw tells the server and forgets the id even if the request fails", async () => {
    const { t, f, storage } = mk();
    await t.grant();
    f.mockRejectedValueOnce(new Error("offline"));
    await t.withdraw();
    expect(storage.data.size).toBe(0);
    expect(await t.track("page_view")).toBe(false);
  });
});
