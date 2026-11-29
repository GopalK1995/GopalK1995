// AUD-071: test keys are isolated to sandbox workspaces; PATCH and DELETE require the version the client read (428).
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { item, collection, RESOURCES } from "../crud";
import type { Deps } from "../handler";
import type { KeyStore } from "../auth";
import { clientVersion, parseIfMatch, requireVersion } from "../preconditions";
import { BOT, WS, fakeDb, grantsFor, keyRow, memoryIdem, memoryKeyStore, memoryLogger, okRate } from "./helpers";

const SECRET = "test-jwt-secret-test-jwt-secret-0123";
const perms = { "leads.read": "all", "leads.create": "all", "leads.write": "all", "leads.delete": "all" };
const ctxId = (id: string) => ({ params: Promise.resolve({ id }) });
const lead = { id: "50000000-0000-4000-8000-000000000001", workspace_id: WS, owner_id: BOT, version: 3, full_name: "A" };

function setup(opts: { env?: "live" | "test"; sandbox?: boolean | "absent" } = {}) {
  const { row, secret } = keyRow({ scopes: ["leads:read", "leads:write"] }, opts.env ?? "live");
  const f = fakeDb({ leads: { data: lead, error: null } });
  const base = memoryKeyStore(row);
  const store: KeyStore = opts.sandbox === "absent" || opts.sandbox === undefined ? base : { ...base, workspaceIsSandbox: async () => opts.sandbox === true };
  const deps: Deps = { store, jwtSecret: SECRET, makeDb: () => f.db, loadGrants: async () => grantsFor(perms), rate: okRate, idempotency: memoryIdem(), logger: memoryLogger(), configured: () => true };
  const req = (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers); headers.set("authorization", `Bearer ${secret}`);
    return new Request(`https://app.test/api/v1${path}`, { ...init, headers });
  };
  return { deps, req };
}

describe("preconditions helpers", () => {
  it("parses If-Match forms", () => {
    expect(parseIfMatch('"3"')).toBe(3); expect(parseIfMatch('W/"7"')).toBe(7); expect(parseIfMatch("4")).toBe(4);
    for (const v of ["*", '"a"', '"1","2"', "0", "", null]) expect(parseIfMatch(v as string | null)).toBeNull();
  });
  it("body wins over query over header", () => {
    expect(clientVersion({ body: 2, query: "5", headerIfMatch: '"9"' })).toBe(2);
    expect(clientVersion({ query: "5", headerIfMatch: '"9"' })).toBe(5);
    expect(clientVersion({ headerIfMatch: '"9"' })).toBe(9);
    expect(clientVersion({})).toBeNull();
  });
  it("throws 428 with the current version", () => {
    try { requireVersion({}, 3); throw new Error("no throw"); } catch (e) {
      expect((e as { status: number }).status).toBe(428);
      expect((e as { opts: { extra: unknown } }).opts.extra).toEqual({ current_version: 3 });
    }
  });
});

describe("PATCH and DELETE require a version (428)", () => {
  const h = () => { const s = setup(); return { s, h: item(RESOURCES.leads, s.deps) }; };
  it("PATCH without expected_version or If-Match is 428 with a clear problem body", async () => {
    const { s, h: hh } = h();
    const r = await hh.PATCH!(s.req(`/leads/${lead.id}`, { method: "PATCH", body: JSON.stringify({ full_name: "Z" }) }), ctxId(lead.id));
    expect(r.status).toBe(428);
    const b = (await r.json()) as Record<string, unknown>;
    expect(b.code).toBe("precondition_required"); expect(String(b.detail)).toContain("expected_version"); expect(b.current_version).toBe(3);
  });
  it("DELETE without a version is 428", async () => {
    const { s, h: hh } = h();
    expect((await hh.DELETE!(s.req(`/leads/${lead.id}`, { method: "DELETE" }), ctxId(lead.id))).status).toBe(428);
  });
  it("a version in the body, in If-Match or in the query passes the gate", async () => {
    const { s, h: hh } = h();
    const a = await hh.PATCH!(s.req(`/leads/${lead.id}`, { method: "PATCH", body: JSON.stringify({ full_name: "Z", expected_version: 3 }) }), ctxId(lead.id));
    const b = await hh.PATCH!(s.req(`/leads/${lead.id}`, { method: "PATCH", headers: { "if-match": '"3"' }, body: JSON.stringify({ full_name: "Z" }) }), ctxId(lead.id));
    const c = await hh.DELETE!(s.req(`/leads/${lead.id}?expected_version=3`, { method: "DELETE" }), ctxId(lead.id));
    for (const r of [a, b, c]) expect(r.status).not.toBe(428);
  });
});

describe("test keys are isolated from live workspaces", () => {
  it("a test key on a non-sandbox workspace is 403 and never reaches the data", async () => {
    const s = setup({ env: "test", sandbox: false });
    const r = await collection(RESOURCES.leads, s.deps).GET(s.req("/leads"));
    expect(r.status).toBe(403);
    expect(((await r.json()) as { reason?: string }).reason).toBe("test_key_live_workspace");
  });
  it("a test key whose store cannot vouch for a sandbox is refused (fail closed)", async () => {
    const s = setup({ env: "test", sandbox: "absent" });
    expect((await collection(RESOURCES.leads, s.deps).GET(s.req("/leads"))).status).toBe(403);
  });
  it("a test key on a sandbox workspace works, and live keys are unaffected", async () => {
    const t = setup({ env: "test", sandbox: true });
    expect((await item(RESOURCES.leads, t.deps).GET(t.req(`/leads/${lead.id}`), ctxId(lead.id))).status).toBe(200);
    const l = setup({ env: "live", sandbox: false });
    expect((await item(RESOURCES.leads, l.deps).GET(l.req(`/leads/${lead.id}`), ctxId(lead.id))).status).toBe(200);
  });
});
