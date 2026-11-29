// AUD-131: Meta organic sync correctness and cadence. Mocked Graph responses only (no network, no real Meta call). The Graph call shapes
// and header names asserted here are what the code SENDS / READS; Meta accepting them is UNVERIFIED until a live run.
import { describe, expect, it } from "vitest";
import { makeOrganicGraph, usagePct } from "../graph";
import { mapAccountInsights } from "../mappers";
import { MAX_POST_PAGES, organicStep, resumeOf, USAGE_STOP_PCT } from "../sync";
import { socialRun } from "../stream";
import { EMPTY_METRICS, type AccountDay, type OrganicGateway, type PostMetrics, type RemotePost, type Scope, type SocialStore, type StoredPost } from "../types";
import { dmScopeMissing } from "../../../meta-ads/outbound";

const NOW = new Date("2026-11-26T09:30:00Z");   // 15:00 IST
const h = (hours: number) => new Date(NOW.getTime() - hours * 3600e3).toISOString();
const json = (b: unknown, headers: Record<string, string> = {}, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", ...headers } });
const istStart = (day: string) => String(Math.floor(Date.parse(`${day}T00:00:00+05:30`) / 1000));

describe("usage headers (x-app-usage, x-business-use-case-usage)", () => {
  const hd = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
  it("takes the highest of call_count / total_time / total_cputime", () => {
    expect(usagePct(hd({ "x-app-usage": JSON.stringify({ call_count: 12, total_time: 80, total_cputime: 30 }) }))).toBe(80);
  });
  it("reads the per-id business-use-case shape, and an active block counts as 100", () => {
    expect(usagePct(hd({ "x-business-use-case-usage": JSON.stringify({ "123": [{ type: "instagram", call_count: 40, total_time: 10, total_cputime: 5, estimated_time_to_regain_access: 0 }] }) }))).toBe(40);
    expect(usagePct(hd({ "x-business-use-case-usage": JSON.stringify({ "123": [{ call_count: 1, estimated_time_to_regain_access: 12 }] }) }))).toBe(100);
  });
  it("is null with no header and never throws on junk", () => {
    expect(usagePct(hd({}))).toBeNull();
    expect(usagePct(hd({ "x-app-usage": "not json" }))).toBeNull();
    expect(usagePct(hd({ "x-app-usage": "[1,2]" }))).toBeNull();
  });
  it("the gateway remembers the highest usage it saw on a response", async () => {
    const fetch = (async () => json({ id: "ig1", followers_count: 3 }, { "x-app-usage": JSON.stringify({ call_count: 91 }) })) as unknown as typeof globalThis.fetch;
    const g = makeOrganicGraph({ apiBase: "https://g.test", version: "v21.0", pageToken: "T", igUserId: "ig1", fetch, sleep: async () => undefined });
    expect(g.usagePct?.()).toBe(0);
    await g.profile("instagram");
    expect(g.usagePct?.()).toBe(91);
  });
});

describe("account windows are IST days", () => {
  const make = (now: Date) => {
    const urls: URL[] = [];
    const fetch = (async (u: string) => {
      const url = new URL(u); urls.push(url);
      const metric = url.searchParams.get("metric")!;
      if (url.searchParams.get("metric_type") === "total_value") return json({ data: [{ name: metric, total_value: { value: 4 } }] });
      return json({ data: [{ name: metric, values: [{ value: 9, end_time: "2026-11-24T19:00:00+0000" }] }] });
    }) as unknown as typeof globalThis.fetch;
    return { urls, g: makeOrganicGraph({ apiBase: "https://g.test", version: "v21.0", pageToken: "T", igUserId: "ig1", pageId: "pg1", fetch, sleep: async () => undefined, now: () => now.getTime() }) };
  };

  it("time-series calls span 00:00 IST of the first day to 00:00 IST after the last, clamped to now", async () => {
    const { g, urls } = make(NOW);
    await g.accountDays("instagram", { since: "2026-11-23", until: "2026-11-25" });
    const reach = urls.find((u) => u.searchParams.get("metric") === "reach")!;
    expect(reach.searchParams.get("since")).toBe(istStart("2026-11-23"));
    expect(reach.searchParams.get("until")).toBe(istStart("2026-11-26"));   // 00:00 IST on the 26th, already past
  });
  it("a window that ends in the future is cut at now", async () => {
    const { g, urls } = make(NOW);
    await g.accountDays("instagram", { since: "2026-11-25", until: "2026-11-26" });
    const reach = urls.find((u) => u.searchParams.get("metric") === "reach")!;
    expect(Number(reach.searchParams.get("until"))).toBe(Math.floor(NOW.getTime() / 1000));
  });
  it("total_value metrics are asked once per IST day, each day's own window, and land on that exact day", async () => {
    const { g, urls } = make(NOW);
    const days = await g.accountDays("instagram", { since: "2026-11-24", until: "2026-11-25" });
    const pv = urls.filter((u) => u.searchParams.get("metric") === "profile_views");
    expect(pv.map((u) => [u.searchParams.get("since"), u.searchParams.get("until")])).toEqual([[istStart("2026-11-24"), istStart("2026-11-25")], [istStart("2026-11-25"), istStart("2026-11-26")]]);
    expect(days.filter((d) => d.profileViews === 4).map((d) => d.day).sort()).toEqual(["2026-11-24", "2026-11-25"]);
  });
  it("a day that has not started yet is not asked for", async () => {
    const { g, urls } = make(NOW);
    await g.accountDays("instagram", { since: "2026-11-26", until: "2026-11-27" });
    const pv = urls.filter((u) => u.searchParams.get("metric") === "profile_views");
    expect(pv).toHaveLength(1);   // 26th only; the 27th starts after now
  });
  it("end_time is labelled by its IST day (the day before it closes, in IST), not the UTC date", () => {
    const rows = mapAccountInsights({ data: [{ name: "reach", values: [{ value: 9, end_time: "2026-11-24T19:00:00+0000" }] }] });
    expect(rows).toEqual([expect.objectContaining({ day: "2026-11-24", reach: 9 })]);   // end 19:00Z = 00:30 IST on the 25th, one day earlier = 24 Nov IST (the UTC date would say the 23rd)
  });
  it("an explicit day on a value wins over end_time", () => {
    expect(mapAccountInsights({ data: [{ name: "profile_views", values: [{ value: 3, day: "2026-11-20" }] }] })[0]).toMatchObject({ day: "2026-11-20", profileViews: 3 });
  });
  it("Facebook reach falls back to the media-view metric when the first name is refused, and reports nothing when the fallback works", async () => {
    const seen: string[] = [];
    const fetch = (async (u: string) => {
      const url = new URL(u); const m = url.searchParams.get("metric")!; seen.push(m);
      if (m === "page_impressions_unique") return json({ error: { message: "x", type: "OAuthException", code: 100 } }, {}, 400);
      return json({ data: [{ name: m, values: [{ value: 11, end_time: "2026-11-25T08:00:00+0000" }] }] });
    }) as unknown as typeof globalThis.fetch;
    const g = makeOrganicGraph({ apiBase: "https://g.test", version: "v21.0", pageToken: "T", pageId: "pg1", fetch, sleep: async () => undefined, now: () => NOW.getTime() });
    const rep: string[] = [];
    const days = await g.accountDays("facebook", { since: "2026-11-24", until: "2026-11-25" }, (m, c) => rep.push(`${m}:${c}`));
    expect(seen).toContain("page_total_media_view_unique");
    expect(rep).toEqual([]);
    expect(days.some((d) => d.reach === 11)).toBe(true);
  });
});

// ---- sync: paging cursor, usage budget -------------------------------------------------------------------------------------------
const C: Scope & { igUserId: string; pageId?: string } = { tenantId: "t1", workspaceId: "w1", connectionId: "c1", igUserId: "ig1" };
class Mem implements SocialStore {
  posts = new Map<string, { id: string; p: RemotePost; status: string }>();
  async ensureAccount(i: Parameters<SocialStore["ensureAccount"]>[0]) {
    const last = [...this.posts.values()].filter((x) => x.p.kind !== "story").map((x) => x.p.postedAt).sort().at(-1) ?? null;
    return { id: `acc-${i.platform}-${i.externalId}`, lastPostAt: last };
  }
  async upsertPosts(i: Parameters<SocialStore["upsertPosts"]>[0]) { for (const p of i.posts) this.posts.set(p.externalId, { id: `p-${p.externalId}`, p, status: p.status }); }
  async listPosts(): Promise<StoredPost[]> { return [...this.posts.values()].map((x) => ({ id: x.id, externalId: x.p.externalId, kind: x.p.kind, postedAt: x.p.postedAt, status: x.status as StoredPost["status"], lastMetricsAt: null, hasMetrics: false })); }
  async setPostStatus() { /* */ }
  async upsertPostMetrics() { /* */ }
  async upsertAccountMetrics() { /* */ }
  async markSynced() { /* */ }
}
const rp = (id: string, hoursAgo: number): RemotePost => ({ externalId: id, kind: "feed", caption: null, permalink: null, mediaUrl: null, postedAt: h(hoursAgo) });
const M = (): PostMetrics => ({ ...EMPTY_METRICS, reach: 10, likes: 1 });

describe("history paging cursor (INTG-010: 'correct since cursor')", () => {
  /** An account with `n` posts, 50 per page, newest first; `after` is the offset. Records every call. */
  const history = (n: number, calls: { after?: string; since?: string }[]): OrganicGateway => ({
    kind: "fake",
    async profile() { return { externalId: "ig1", displayName: "x", username: "x", followers: 5 }; },
    async posts(_p, i) {
      calls.push({ after: i.after, since: i.since });
      const from = i.after ? Number(i.after) : 0, items = Array.from({ length: Math.min(50, n - from) }, (_, k) => rp(`m${from + k}`, 1 + (from + k) * 2));
      return { items, after: from + 50 < n ? String(from + 50) : undefined };
    },
    async stories() { return []; },
    async postMetrics() { return M(); },
    async accountDays(): Promise<AccountDay[]> { return []; },
  });

  it("a first run that hits the page cap saves where it stopped, and the next run continues there instead of starting from the newest post", async () => {
    const st = new Mem(), calls: { after?: string }[] = [];
    const gwy = history(MAX_POST_PAGES * 50 + 120, calls);
    const r1 = await organicStep({ store: st, gateway: gwy, now: () => NOW }, C, () => undefined);
    const resume1 = resumeOf(r1.cursor);
    expect(Object.keys(resume1)).toEqual(["instagram:ig1"]);
    expect(resume1["instagram:ig1"]![0]!.after).toBe(String(MAX_POST_PAGES * 50));
    expect(r1.status).toBe("partial");
    expect(st.posts.size).toBe(MAX_POST_PAGES * 50);

    calls.length = 0;
    const r2 = await organicStep({ store: st, gateway: gwy, now: () => NOW }, C, () => undefined, r1.cursor);
    expect(calls.some((c) => c.after === String(MAX_POST_PAGES * 50))).toBe(true);   // the older stretch was read
    expect(st.posts.size).toBe(MAX_POST_PAGES * 50 + 120);
    expect(resumeOf(r2.cursor)).toEqual({});   // nothing left
    // (the run may still be "partial": 620 never-measured posts exceed the per-run metrics budget; that is a different, honest limit)
  });

  it("junk in a stored cursor is ignored", () => {
    expect(resumeOf(null)).toEqual({});
    expect(resumeOf({ resume: { "instagram:ig1": [{ after: 5 }, "x", { after: "9", since: "not a date" }] } })).toEqual({});
    expect(resumeOf({ resume: { "instagram:ig1": { after: "9", since: "2026-11-01T00:00:00Z" } } })).toEqual({ "instagram:ig1": [{ after: "9", since: "2026-11-01T00:00:00Z" }] });
  });
});

describe("Meta usage budget", () => {
  it("stops reading metrics when the usage header crosses the line: partial with rate_budget, not an error, and the rest waits for the next slot", async () => {
    const st = new Mem(); let pct = 0, metricCalls = 0;
    const g: OrganicGateway = {
      kind: "fake", usagePct: () => pct,
      async profile() { return { externalId: "ig1", displayName: "x", username: "x", followers: 5 }; },
      async posts() { return { items: [rp("a", 30), rp("b", 40), rp("c", 50), rp("d", 60)] }; },
      async stories() { return []; },
      async postMetrics() { metricCalls++; if (metricCalls >= 2) pct = USAGE_STOP_PCT; return M(); },
      async accountDays(): Promise<AccountDay[]> { throw new Error("must not be called over budget"); },
    };
    const r = await organicStep({ store: st, gateway: g, now: () => NOW }, C, () => undefined);
    expect(metricCalls).toBe(2);
    expect(r.status).toBe("partial");
    expect(r.reason).toContain("instagram.rate_budget");
  });
  it("under the line nothing changes", async () => {
    const st = new Mem(); let calls = 0;
    const g: OrganicGateway = {
      kind: "fake", usagePct: () => USAGE_STOP_PCT - 1,
      async profile() { return { externalId: "ig1", displayName: "x", username: "x", followers: 5 }; },
      async posts() { return { items: [rp("a", 30), rp("b", 40)] }; },
      async stories() { return []; },
      async postMetrics() { calls++; return M(); },
      async accountDays(): Promise<AccountDay[]> { return []; },
    };
    const r = await organicStep({ store: st, gateway: g, now: () => NOW }, C, () => undefined);
    expect(calls).toBe(2);
    expect(r.reason ?? "").not.toContain("rate_budget");
  });
});

describe("one Instagram account behind two Pages is read once (no double counting)", () => {
  it("the second Page that lists the same igUserId syncs Facebook only", async () => {
    const igProfileCalls: string[] = [];
    const st = new Mem();
    const secrets = { access_token: "real", page_id: "pgA", page_token: "tA", ig_user_id: "ig1", pages_json: JSON.stringify([{ id: "pgA", token: "tA", igUserId: "ig1" }, { id: "pgB", token: "tB", igUserId: "ig1" }]) };
    const ctx = { conn: { id: "c1", tenantId: "t1", workspaceId: "w1" }, secrets: async () => secrets, reject: () => undefined } as never;
    const gatewayFor = (page: { id: string }): OrganicGateway => ({
      kind: "fake",
      async profile(p) { if (p === "instagram") igProfileCalls.push(page.id); return { externalId: p === "instagram" ? "ig1" : page.id, displayName: "x", username: null, followers: 1 }; },
      async posts() { return { items: [] }; }, async stories() { return []; }, async postMetrics() { return null; }, async accountDays() { return []; },
    });
    await socialRun(ctx, { env: {}, store: st, now: () => NOW, gatewayFor } as never);
    expect(igProfileCalls).toEqual(["pgA"]);
  });
});

describe("DM dispatcher scope check (INTG-039)", () => {
  it("is missing only when the granted list is known and lacks instagram_manage_messages", () => {
    expect(dmScopeMissing(undefined)).toBe(false);
    expect(dmScopeMissing({})).toBe(false);
    expect(dmScopeMissing({ scopesGranted: [] })).toBe(false);   // unknown: never blocks a send that could work
    expect(dmScopeMissing({ scopesGranted: ["instagram_basic"] })).toBe(true);
    expect(dmScopeMissing({ scopesGranted: ["instagram_basic", "instagram_manage_messages"] })).toBe(false);
  });
});
