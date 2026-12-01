import { beforeEach, describe, expect, it } from "vitest";
import { memoryStore, rateLimit } from "@/lib/security/rate-limit";
import { hmac } from "../util";
import { metaPlatformGet, metaPlatformPost, splitEntries, type MetaAssetPlatform, type MetaAssetRoute, type MetaPlatformDeps, type MetaPlatformReq } from "../meta-platform";
import type { NewInbox } from "../receive";

const APP_SECRET = "platform-app-secret-VALUE";
const OLD_SECRET = "previous-app-secret-VALUE";
const TOKEN = "platform-verify-token";

const A: MetaAssetRoute = { tenantId: "t-A", workspaceId: "w-A", integrationId: "int-A", connectorId: "meta-ads", status: "connected" };
const B: MetaAssetRoute = { tenantId: "t-B", workspaceId: "w-B", integrationId: "int-B", connectorId: "meta-ads", status: "connected" };

class Store {
  assets = new Map<string, MetaAssetRoute>();
  rows: (NewInbox & { id: number })[] = [];
  async routeAsset(p: MetaAssetPlatform, id: string) { return this.assets.get(`${p}:${id}`) ?? null; }
  async insertInbox(n: NewInbox) {
    if (this.rows.some((r) => r.connectorId === n.connectorId && r.providerEventId === n.providerEventId)) return { id: null, duplicate: true };
    const id = this.rows.length + 1; this.rows.push({ ...n, id }); return { id, duplicate: false };
  }
  async deleteInbox(id: number) { this.rows = this.rows.filter((r) => r.id !== id); }
}

let store: Store, logs: string[], queued: [string, number, string][], enqueueFails: boolean;
function deps(over: Partial<MetaPlatformDeps> = {}): MetaPlatformDeps {
  const rl = memoryStore();
  const line = (m: string, f?: Record<string, unknown>) => logs.push(`${m} ${JSON.stringify(f ?? {})}`);
  return {
    store, enabled: true, appSecrets: [APP_SECRET], verifyToken: TOKEN,
    rate: (scope, id, cfg) => Promise.resolve(rateLimit(scope, id, cfg, { store: rl, now: 1_700_000_000_000 })),
    enqueue: async (c, id, t) => { if (enqueueFails) throw new Error("pgmq down"); queued.push([c, id, t]); },
    log: { warn: line, error: line }, ...over,
  };
}
const post = (body: string, headers: Record<string, string> = {}): MetaPlatformReq => ({ method: "POST", headers: new Headers(headers), query: new URLSearchParams(), contentLength: null, ip: "1.2.3.4", readBody: async () => body });
const get = (qs: string): MetaPlatformReq => ({ method: "GET", headers: new Headers(), query: new URLSearchParams(qs), contentLength: null, ip: "1.2.3.4", readBody: async () => "" });
const sig = (b: string, s = APP_SECRET) => ({ "x-hub-signature-256": "sha256=" + hmac(s, b, "hex") });

const leadgen = (pageId: string, leadgenId: string) => ({ id: pageId, time: 1, changes: [{ field: "leadgen", value: { leadgen_id: leadgenId, page_id: pageId, created_time: 1 } }] });
const page = (...entries: unknown[]) => JSON.stringify({ object: "page", entry: entries });

beforeEach(() => {
  store = new Store(); logs = []; queued = []; enqueueFails = false;
  store.assets.set("facebook_page:111", A);
  store.assets.set("facebook_page:222", B);
  store.assets.set("instagram:333", B);
});

describe("GET handshake", () => {
  it("echoes the challenge for the platform token only", async () => {
    const ok = await metaPlatformGet(deps(), get(`hub.mode=subscribe&hub.verify_token=${TOKEN}&hub.challenge=abc123`));
    expect(ok).toMatchObject({ status: 200, text: "abc123" });
    expect((await metaPlatformGet(deps(), get("hub.mode=subscribe&hub.verify_token=guess&hub.challenge=abc123"))).status).toBe(403);
    expect((await metaPlatformGet(deps(), get(`hub.mode=unsubscribe&hub.verify_token=${TOKEN}&hub.challenge=abc123`))).status).toBe(403);
    expect((await metaPlatformGet(deps(), get(`hub.mode=subscribe&hub.verify_token=${TOKEN}`))).status).toBe(403);
  });
  it("is 503 when the token is not configured and 404 when disabled", async () => {
    expect((await metaPlatformGet(deps({ verifyToken: undefined }), get(`hub.mode=subscribe&hub.verify_token=${TOKEN}&hub.challenge=x`))).status).toBe(503);
    expect((await metaPlatformGet(deps({ enabled: false }), get(`hub.mode=subscribe&hub.verify_token=${TOKEN}&hub.challenge=x`))).status).toBe(404);
  });
});

describe("POST signature", () => {
  it("rejects a missing, wrong or tampered signature and stores nothing", async () => {
    const body = page(leadgen("111", "9001"));
    expect((await metaPlatformPost(deps(), post(body))).status).toBe(401);
    expect((await metaPlatformPost(deps(), post(body, sig(body, "wrong")))).status).toBe(401);
    expect((await metaPlatformPost(deps(), post(body + " ", sig(body)))).status).toBe(401);
    expect(store.rows).toEqual([]); expect(queued).toEqual([]);
    expect(logs.join("\n")).not.toContain(APP_SECRET);
  });
  it("accepts the previous secret during a rotation, and neither once both are gone", async () => {
    const body = page(leadgen("111", "9001"));
    expect((await metaPlatformPost(deps({ appSecrets: [APP_SECRET, OLD_SECRET] }), post(body, sig(body, OLD_SECRET)))).status).toBe(200);
    expect((await metaPlatformPost(deps({ appSecrets: [APP_SECRET] }), post(body, sig(body, OLD_SECRET)))).status).toBe(401);
  });
  it("is 503 without an app secret, 404 when disabled, 413 when oversized", async () => {
    const body = page(leadgen("111", "9001"));
    expect((await metaPlatformPost(deps({ appSecrets: [] }), post(body, sig(body)))).status).toBe(503);
    expect((await metaPlatformPost(deps({ enabled: false }), post(body, sig(body)))).status).toBe(404);
    expect((await metaPlatformPost(deps(), { ...post(body, sig(body)), contentLength: 2_000_000 })).status).toBe(413);
  });
});

describe("POST routing", () => {
  it("routes two tenants from one delivery to their own workspace", async () => {
    const body = page(leadgen("111", "9001"), leadgen("222", "9002"));
    const r = await metaPlatformPost(deps(), post(body, sig(body)));
    expect(r).toMatchObject({ status: 200, json: { ok: true, routed: 2, duplicate: 0, ignored: 0 } });
    expect(store.rows.map((x) => [x.tenantId, x.workspaceId, x.connectionId, x.connectorId, x.signatureOk])).toEqual([
      ["t-A", "w-A", "int-A", "meta-ads", true], ["t-B", "w-B", "int-B", "meta-ads", true],
    ]);
    expect(queued).toEqual([["meta-ads", 1, "t-A"], ["meta-ads", 2, "t-B"]]);
    // each row carries only its own entry: tenant A never sees tenant B's lead
    expect(store.rows[0]!.body).toContain("9001"); expect(store.rows[0]!.body).not.toContain("9002");
    expect(store.rows[1]!.body).toContain("9002"); expect(store.rows[1]!.body).not.toContain("9001");
  });
  it("routes Instagram by account id and ignores unknown or released assets without failing the delivery", async () => {
    const ig = JSON.stringify({ object: "instagram", entry: [{ id: "333", messaging: [] }, { id: "444", messaging: [] }] });
    expect(await metaPlatformPost(deps(), post(ig, sig(ig)))).toMatchObject({ status: 200, json: { routed: 1, ignored: 1 } });
    expect(store.rows).toHaveLength(1); expect(store.rows[0]!.tenantId).toBe("t-B");
    store.assets.set("facebook_page:555", { ...A, status: "disconnected" });
    const gone = page(leadgen("555", "1"), leadgen("999", "2"));
    expect(await metaPlatformPost(deps(), post(gone, sig(gone)))).toMatchObject({ status: 200, json: { routed: 0, ignored: 2 } });
    expect(store.rows).toHaveLength(1);
  });
  it("never trusts a tenant named in the payload, and never routes a Page id as an Instagram id", async () => {
    const evil = JSON.stringify({ object: "page", tenant_id: "t-B", entry: [{ id: "111", tenant_id: "t-B", workspace_id: "w-B", changes: [] }] });
    await metaPlatformPost(deps(), post(evil, sig(evil)));
    expect(store.rows[0]).toMatchObject({ tenantId: "t-A", workspaceId: "w-A" });
    const cross = JSON.stringify({ object: "instagram", entry: [{ id: "111" }] });   // 111 is a Page, not an IG account
    expect(await metaPlatformPost(deps(), post(cross, sig(cross)))).toMatchObject({ json: { routed: 0, ignored: 1 } });
  });
  it("does not route a non meta-ads integration and drops other objects", async () => {
    store.assets.set("facebook_page:666", { ...A, connectorId: "whatsapp" });
    const b = page(leadgen("666", "1"));
    expect(await metaPlatformPost(deps(), post(b, sig(b)))).toMatchObject({ json: { routed: 0, ignored: 1 } });
    const wa = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "111" }] });
    expect(await metaPlatformPost(deps(), post(wa, sig(wa)))).toMatchObject({ status: 200, json: { routed: 0 } });
    const junk = "not json";
    expect((await metaPlatformPost(deps(), post(junk, sig(junk)))).status).toBe(200);
    expect(store.rows).toEqual([]);
  });
});

describe("POST idempotency and failure", () => {
  it("a Meta retry of the same delivery is stored and queued once", async () => {
    const body = page(leadgen("111", "9001"));
    await metaPlatformPost(deps(), post(body, sig(body)));
    const again = await metaPlatformPost(deps(), post(body, sig(body)));
    expect(again).toMatchObject({ status: 200, json: { routed: 0, duplicate: 1 } });
    expect(store.rows).toHaveLength(1); expect(queued).toHaveLength(1);
  });
  it("an enqueue failure returns 503 and removes the rows so the retry is processed", async () => {
    const body = page(leadgen("111", "9001"), leadgen("222", "9002"));
    enqueueFails = true;
    expect((await metaPlatformPost(deps(), post(body, sig(body)))).status).toBe(503);
    expect(store.rows).toEqual([]);
    enqueueFails = false;
    expect(await metaPlatformPost(deps(), post(body, sig(body)))).toMatchObject({ status: 200, json: { routed: 2 } });
  });
  it("logs counts only, never bodies, asset ids or secrets", async () => {
    const body = page(leadgen("999", "customer-private-1"));
    await metaPlatformPost(deps(), post(body, sig(body)));
    await metaPlatformPost(deps(), post(body, sig(body, "wrong")));
    const all = logs.join("\n");
    for (const s of [APP_SECRET, "customer-private-1", "999", TOKEN]) expect(all).not.toContain(s);
  });
});

describe("splitEntries", () => {
  it("keeps one body per valid entry and skips malformed ids", () => {
    const r = splitEntries(page(leadgen("111", "1"), { id: "abc" }, { id: 222 }, null));
    expect(r?.map((x) => x.externalId)).toEqual(["111", "222"]);
    expect(splitEntries('{"object":"user","entry":[{"id":"1"}]}')).toEqual([]);
    expect(splitEntries("nope")).toBeNull();
  });
});
