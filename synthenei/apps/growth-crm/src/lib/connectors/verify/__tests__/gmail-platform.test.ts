import { createSign, generateKeyPairSync } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { memoryStore, rateLimit } from "@/lib/security/rate-limit";
import type { Db } from "@/lib/db/client";
import { gmailConnector, setGmailRuntimeFactory } from "../../google/gmail/connector";
import { MAILBOXES_SETTING, mailboxesOf, recordGmailMailboxes, rowHasMailbox } from "../../google/gmail/mailbox";
import { decodeGmailPush, historyIdOfStored } from "../../google/gmail/push";
import { gmailPlatformPost, gmailPushAudience, type GmailPlatformDeps, type GmailPlatformReq, type GmailRoute } from "../gmail-platform";
import type { NewInbox } from "../receive";

const NOW = 1_700_000_000_000;
const AUD = "https://app.example.test/api/webhooks/gmail";
const SA = "push@project.iam.gserviceaccount.com";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...(publicKey.export({ format: "jwk" }) as object), kid: "k1" } as Record<string, unknown>;
const b = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const mint = (over: Record<string, unknown> = {}, key = privateKey) => {
  const head = b({ alg: "RS256", kid: "k1" }), pay = b({ iss: "https://accounts.google.com", aud: AUD, exp: NOW / 1000 + 600, email: SA, email_verified: true, ...over });
  return `${head}.${pay}.${createSign("RSA-SHA256").update(`${head}.${pay}`).sign(key).toString("base64url")}`;
};
const data = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64");
const envelope = (email = "Agent@Example.com", messageId = "100", extra: Record<string, unknown> = {}) => JSON.stringify({ message: { data: data({ emailAddress: email, historyId: 4242 }), messageId }, subscription: "projects/p/subscriptions/s", ...extra });

const A: GmailRoute = { tenantId: "t-A", workspaceId: "w-A", integrationId: "int-A" };
const B: GmailRoute = { tenantId: "t-B", workspaceId: "w-B", integrationId: "int-B" };

class Store {
  boxes = new Map<string, GmailRoute[]>();
  rows: (NewInbox & { id: number })[] = [];
  lookups = 0; lookupFails = false; seq = 0;
  async routeMailbox(e: string) { this.lookups++; if (this.lookupFails) throw new Error("db"); return this.boxes.get(e) ?? []; }
  async insertInbox(n: NewInbox) {
    if (this.rows.some((r) => r.connectorId === n.connectorId && r.providerEventId === n.providerEventId)) return { id: null, duplicate: true };
    const id = ++this.seq; this.rows.push({ ...n, id }); return { id, duplicate: false };
  }
  async deleteInbox(id: number) { this.rows = this.rows.filter((r) => r.id !== id); }
}

let store: Store, logs: string[], queued: [string, number, string][], enqueueFails: boolean;
function deps(over: Partial<GmailPlatformDeps> = {}): GmailPlatformDeps {
  const rl = memoryStore();
  const line = (m: string, f?: Record<string, unknown>) => logs.push(`${m} ${JSON.stringify(f ?? {})}`);
  return {
    store, enabled: true, audience: AUD, serviceAccount: SA, now: () => NOW, fetchKeys: async () => [jwk],
    rate: (scope, id, cfg) => Promise.resolve(rateLimit(scope, id, cfg, { store: rl, now: NOW })),
    enqueue: async (c, id, t) => { if (enqueueFails) throw new Error("pgmq down"); queued.push([c, id, t]); },
    log: { warn: line, error: line }, ...over,
  };
}
const req = (body: string, token: string | null = mint(), reads?: { n: number }): GmailPlatformReq => ({ headers: new Headers(token === null ? {} : { authorization: `Bearer ${token}` }), contentLength: null, ip: "1.2.3.4", readBody: async () => { if (reads) reads.n++; return body; } });

beforeEach(() => { store = new Store(); logs = []; queued = []; enqueueFails = false; store.boxes.set("agent@example.com", [A]); });

describe("gmail platform push: authentication", () => {
  it("answers 401 without reading anything when the token is missing or bad", async () => {
    const reads = { n: 0 };
    const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    for (const t of [null, "garbage", mint({}, other), mint({ aud: "https://other" }), mint({ exp: NOW / 1000 - 1 }), mint({ email: "attacker@p.iam.gserviceaccount.com" }), mint({ email_verified: false }), mint({ iss: "https://evil" })]) {
      expect((await gmailPlatformPost(deps(), req(envelope(), t, reads))).status).toBe(401);
    }
    expect((await gmailPlatformPost(deps(), req("", null))).status).toBe(401);
    expect(reads.n).toBe(0);
    expect(store.lookups).toBe(0);
    expect(store.rows).toEqual([]);
  });
  it("fails closed when the service account or audience is not configured, and is 404 when disabled", async () => {
    expect((await gmailPlatformPost(deps({ serviceAccount: "" }), req(envelope()))).status).toBe(503);
    expect((await gmailPlatformPost(deps({ audience: "" }), req(envelope()))).status).toBe(503);
    expect((await gmailPlatformPost(deps({ enabled: false }), req(envelope()))).status).toBe(404);
    expect(store.rows).toEqual([]);
  });
  it("derives the audience from APP_BASE_URL with an override", () => {
    expect(gmailPushAudience({ APP_BASE_URL: "https://app.example.test/" })).toBe(AUD);
    expect(gmailPushAudience({ APP_BASE_URL: "https://app.example.test", GMAIL_PUBSUB_AUDIENCE: " custom " })).toBe("custom");
    expect(gmailPushAudience({})).toBe("");
  });
});

describe("gmail platform push: routing and storage", () => {
  it("routes by the mailbox only, stores no address, enqueues and returns 204", async () => {
    const r = await gmailPlatformPost(deps(), req(envelope("Agent@Example.com", "100", { tenantId: "t-B", workspaceId: "w-B" })));
    expect(r.status).toBe(204);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]).toMatchObject({ connectorId: "gmail", connectionId: "int-A", tenantId: "t-A", workspaceId: "w-A", providerEventId: "int-A:100", signatureOk: true, body: '{"historyId":"4242"}' });
    expect(queued).toEqual([["gmail", 1, "t-A"]]);
    expect(logs).toEqual([]);
  });
  it("is idempotent by messageId and fans out to every connection of that mailbox", async () => {
    store.boxes.set("agent@example.com", [A, B]);
    for (let i = 0; i < 2; i++) expect((await gmailPlatformPost(deps(), req(envelope()))).status).toBe(204);
    expect(store.rows.map((x) => x.providerEventId)).toEqual(["int-A:100", "int-B:100"]);
    expect(queued).toHaveLength(2);
  });
  it("acknowledges and ignores unknown mailboxes and unusable payloads without logging their contents", async () => {
    expect((await gmailPlatformPost(deps(), req(envelope("stranger@secret-domain.test")))).status).toBe(204);
    expect((await gmailPlatformPost(deps(), req("not json SECRET-BODY"))).status).toBe(204);
    expect((await gmailPlatformPost(deps(), req(JSON.stringify({ message: { messageId: "1", data: data({ hello: 1 }) } })))).status).toBe(204);
    expect(store.rows).toEqual([]);
    expect(logs.join("\n")).not.toMatch(/secret|stranger|agent@/i);
  });
  it("asks for redelivery when the lookup or the queue fails, leaving no row behind", async () => {
    store.lookupFails = true;
    expect((await gmailPlatformPost(deps(), req(envelope()))).status).toBe(503);
    store.lookupFails = false; enqueueFails = true;
    expect((await gmailPlatformPost(deps(), req(envelope()))).status).toBe(503);
    expect(store.rows).toEqual([]);
    enqueueFails = false;
    expect((await gmailPlatformPost(deps(), req(envelope()))).status).toBe(204);
    expect(queued).toHaveLength(1);
  });
  it("rejects an oversize body and rate limits a flood", async () => {
    expect((await gmailPlatformPost(deps(), { ...req(envelope()), contentLength: 2_000_000 })).status).toBe(413);
    expect((await gmailPlatformPost(deps({ rate: async () => ({ ok: false, retryAfterSec: 7 }) as never }), req(envelope()))).status).toBe(429);
  });
});

describe("gmail push: parsing, connector hand-off, recorded mailboxes", () => {
  it("decodes only complete notifications and reads both stored shapes", () => {
    expect(decodeGmailPush(envelope())).toEqual({ messageId: "100", emailAddress: "agent@example.com", historyId: "4242" });
    expect(decodeGmailPush(JSON.stringify({ message: { data: data({ emailAddress: "a@b.test", historyId: "1" }) } }))).toBeNull();
    expect(historyIdOfStored('{"historyId":"4242"}')).toBe("4242");
    expect(historyIdOfStored(envelope())).toBe("4242");
    expect(historyIdOfStored("{}")).toBeNull();
  });
  it("the gmail connector turns a stored delivery into one sync request", async () => {
    const asked: string[] = [];
    setGmailRuntimeFactory(async () => ({ deps: {} as never, env: {}, requestSync: async (c) => { asked.push(c.id); } }));
    try {
      const events = await gmailConnector.webhook!.verify({ rawBody: '{"historyId":"4242"}', headers: {} }, {});
      for (const e of events) await gmailConnector.webhook!.handle({ conn: { id: "int-A", tenantId: "t-A" } } as never, e);
      expect(asked).toEqual(["int-A"]);
    } finally { setGmailRuntimeFactory(null); }
  });
  it("collects every grant's address and matches a row on either column", () => {
    const s = { primary_uid: "u1", primary_email: "One@Example.com", refresh_token: "r", "grant:u2": JSON.stringify({ r: "r2", e: "two@example.com" }) };
    expect(mailboxesOf(s)).toEqual({ primary: "one@example.com", all: ["one@example.com", "two@example.com"] });
    expect(rowHasMailbox({ external_account_id: "one@example.com" }, "one@example.com")).toBe(true);
    expect(rowHasMailbox({ settings: { [MAILBOXES_SETTING]: ["two@example.com"] } }, "two@example.com")).toBe(true);
    expect(rowHasMailbox({ external_account_id: null, settings: {} }, "two@example.com")).toBe(false);
  });
  it("records the mailboxes without dropping other settings", async () => {
    let written: Record<string, unknown> | null = null;
    const chain = (data: unknown) => { const q = { select: () => q, eq: () => q, limit: () => q, update: (v: Record<string, unknown>) => { written = v; return q; }, then: (f: (r: unknown) => unknown) => f({ data, error: null }) }; return q; };
    const db = { from: () => chain([{ settings: { keep: 1 } }]) } as unknown as Db;
    const vault = { getSecret: async () => JSON.stringify({ primary_uid: "u1", primary_email: "one@example.com", refresh_token: "r" }), putSecret: async () => "s", deleteSecret: async () => undefined };
    await recordGmailMailboxes(db, vault, { id: "int-A", tenantId: "t-A", credentialSecretId: "sec" } as never);
    expect(written).toEqual({ settings: { keep: 1, [MAILBOXES_SETTING]: ["one@example.com"] }, external_account_id: "one@example.com", external_account_label: "one@example.com" });
  });
});
