import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boardReportDueAt, boardState } from "../breach";
import { BUNDLE_PAGE_SIZE, buildAccessBundle, bundleBody, stripInternal } from "../bundle";
import { BUNDLE_TABLES, NOT_INCLUDED, NOT_SUBJECT_TABLES } from "../bundle-coverage";
import { captureConsent, consentRow } from "../consent";
import { canMove, daysLeft, dueState, inboxCompare } from "../due";
import { buildNotice, noticeVersion, regionLabel } from "../notice";
import { makePrT } from "../strings";
import { maskEmail, normaliseEmail, subjectRefOf } from "../subject";
import type { PublicWorkspace } from "../types";
import { fakeDb } from "./fake-db";

const NOW = Date.UTC(2026, 10, 21, 12);
const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString();

describe("due dates", () => {
  it("states", () => {
    expect(dueState("received", day(10), NOW)).toBe("on_track");
    expect(dueState("received", day(3), NOW)).toBe("due_soon");
    expect(dueState("in_progress", day(-1), NOW)).toBe("overdue");
    expect(dueState("completed", day(-30), NOW)).toBe("closed");
    expect(daysLeft(day(-2), NOW)).toBe(-2);
  });
  it("inbox order: soonest due first, closed last", () => {
    const rows = [
      { id: "c", status: "completed" as const, dueAt: day(-50), receivedAt: day(-80) }, { id: "b", status: "received" as const, dueAt: day(9), receivedAt: day(-20) },
      { id: "a", status: "received" as const, dueAt: day(-3), receivedAt: day(-33) },
    ];
    expect(rows.sort(inboxCompare(NOW)).map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
  it("closed requests stay closed", () => {
    expect(canMove("received", "in_progress")).toBe(true);
    expect(canMove("completed", "in_progress")).toBe(false);
    expect(canMove("rejected", "completed")).toBe(false);
  });
});

describe("subject", () => {
  it("hash ignores case and spaces and matches the email unsubscribe recipe", () => {
    expect(subjectRefOf(" A@B.co ")).toBe(subjectRefOf("a@b.co"));
    expect(subjectRefOf("a@b.co")).toMatch(/^[a-f0-9]{64}$/);
    expect(normaliseEmail(" X@Y.IN ")).toBe("x@y.in");
    expect(maskEmail("person@example.com")).toBe("p***@e***.com");
  });
});

const WS = (n: Partial<PublicWorkspace["notice"]> = {}, o: Partial<PublicWorkspace> = {}): PublicWorkspace => ({ wsUuid: "w", wsSlug: "s", tenantUuid: "t", orgName: "Org One", supportEmail: "help@org.example", responseDays: 20, dataRegion: "ap-southeast-1", dpo: null, notice: n, ...o });
describe("notice", () => {
  const t = makePrT("en");
  it("takes every tenant fact from config and rows", () => {
    const n = buildNotice(WS({ noticeVersion: "v3", effectiveDate: "1 Dec 2026", grievance: { name: "A. Officer", email: "dpo@org.example", hours: "5 days" } }), t);
    const all = n.sections.map((s) => s.body.join(" ")).join("\n");
    expect(n.title).toContain("Org One");
    expect(n.version).toBe("v3");
    expect(all).toContain("within 20 days");
    expect(all).toContain("Singapore");
    expect(all).toContain("A. Officer at dpo@org.example");
    expect(all).toContain("5 days");
  });
  it("tenant overrides replace the generic wording and extra sections are appended", () => {
    const n = buildNotice(WS({ intro: "Custom intro.", retention: "Seven years.", purposes: [{ key: "x", label: "Billing", text: "to invoice you" }], extraSections: [{ heading: "Cookies", body: "None." }] }), t);
    expect(n.sections.find((s) => s.id === "who")?.body).toEqual(["Custom intro."]);
    expect(n.sections.find((s) => s.id === "keep")?.body).toEqual(["Seven years."]);
    expect(n.sections.find((s) => s.id === "why")?.body).toEqual(["Billing: to invoice you"]);
    expect(n.sections.at(-1)).toMatchObject({ heading: "Cookies" });
  });
  it("falls back to the tenant support email, then to the form", () => {
    expect(buildNotice(WS(), t).sections.find((s) => s.id === "grievance")?.body[0]).toContain("help@org.example");
    expect(buildNotice(WS({}, { supportEmail: null }), t).sections.find((s) => s.id === "grievance")?.body[0]).toContain("form on this page");
  });
  it("version defaults and unknown regions are shown as given", () => {
    expect(noticeVersion(WS())).toBe("v1");
    expect(regionLabel("xx-nowhere-9")).toBe("xx-nowhere-9");
  });
  it("English wording names no tenant and has no em dashes", async () => {
    const en = (await import("../../../../messages/en/privacy.json")).default as Record<string, string>;
    const text = Object.values(en).join("\n");
    expect(text).not.toMatch(/lawsome|kaveri|shola|synthan/i);
    expect(text).not.toContain("—");
  });
});

describe("breach register", () => {
  const b = (detectedAt: string, boardNotifiedAt: string | null = null) => ({ detectedAt, boardNotifiedAt, status: "open" as const });
  it("Board report is due 72 hours after detection", () => {
    expect(boardReportDueAt("2026-11-18T00:00:00.000Z")).toBe("2026-11-21T00:00:00.000Z");
    expect(boardState(b(day(-1)), NOW)).toBe("pending");
    expect(boardState(b(day(-4)), NOW)).toBe("overdue");
    expect(boardState(b(day(-4), day(-3)), NOW)).toBe("done");
  });
});

describe("access bundle", () => {
  it("drops internal columns and keeps the person's data", () => {
    expect(stripInternal({ id: "1", tenant_id: "t", workspace_id: "w", owner_id: "o", full_name: "A" })).toEqual({ id: "1", full_name: "A" });
  });
  it("builds every section, scoped to the workspace, and flags unreadable ones in the manifest", async () => {
    const f = fakeDb({ tables: { leads: [{ id: "l", full_name: "Asha Rao", email: "a@b.co", tenant_id: "t", contact_id: "c" }], payments: { error: { code: "42501" } },
      deals: [{ id: "d1" }], conversations: [{ id: "cv1" }], agent_runs: [{ id: "g1", steps: [{ tenant_id: "t", note: "n" }] }], record_links: [{ id: "k", from_id: "l", to_id: "r1" }], records: [{ id: "r1", title: "Stay" }], events: [{ id: "e1" }],
      webhook_endpoints: [{ id: "h1", url: "https://hooks.example.com/s/secret-path", active: true }], integrations: [{ id: "i1", connector_id: "mail" }],
      external_links: [{ id: "x1", integration_id: "i1" }], ai_insights: [{ id: "ai1", model: "m-1", user_id: "u" }] } });
    const svc = fakeDb({ rpc: {} });
    const b = await buildAccessBundle(f.db, { workspaceId: "w", requestId: "q", subjectRef: "h".repeat(64), leadId: "l", now: new Date(NOW), svc: svc.db });
    expect(b.manifest.format).toBe("access-bundle/v1");
    expect(b.data.lead[0]).not.toHaveProperty("tenant_id");
    expect(b.data.ai_insights[0]).not.toHaveProperty("user_id");
    expect(b.data.agent_runs[0].steps).toEqual([{ note: "n" }]);
    const names = b.manifest.sections.map((s) => s.name);
    for (const n of [...BUNDLE_TABLES.filter((t) => !["leads", "contacts", "integrations"].includes(t)), "lead", "contact", "connected_tools", "suppression_status", "anonymous_events"]) expect(names).toContain(n);
    expect(b.manifest.sections.find((s) => s.name === "payments")?.error).toContain("unreadable");
    expect(b.manifest.notes.join(" ")).toContain('"payments" could not be read');
    expect(b.manifest.recipients).toContainEqual(expect.objectContaining({ kind: "webhook", name: "hooks.example.com" }));
    expect(b.manifest.recipients).toContainEqual(expect.objectContaining({ kind: "connected_tool", detail: expect.objectContaining({ holdsRecordOfThisPerson: true }) }));
    expect(b.manifest.recipients).toContainEqual(expect.objectContaining({ kind: "ai_model", name: "m-1" }));
    expect(JSON.stringify(b)).not.toContain("secret-path");
    for (const o of [...f.ops, ...svc.ops].filter((x) => x.op === "select" && x.table !== "webhook_deliveries")) expect(o.filters, o.table).toContainEqual(["eq:workspace_id", "w"]);
    expect(svc.ops.some((o) => o.table === "notifications")).toBe(true);
    expect(svc.ops.some((o) => o.table === "rpc:suppression_check")).toBe(true);
  });
  it("has no row cap: it pages until the database has nothing more", async () => {
    const many = Array.from({ length: BUNDLE_PAGE_SIZE * 6 + 7 }, (_, n) => ({ id: `a${n}`, lead_id: "l" }));
    const f = fakeDb({ tables: { leads: [{ id: "l" }], activities: many } });
    const b = await buildAccessBundle(f.db, { workspaceId: "w", requestId: "q", subjectRef: "h".repeat(64), leadId: "l" });
    expect(b.data.activities).toHaveLength(many.length);
    expect(b.manifest.sections.find((s) => s.name === "activities")).toEqual({ name: "activities", count: many.length, error: null });
  });
  it("keeps paging a second query whose first page the first query already returned", async () => {
    const many = Array.from({ length: BUNDLE_PAGE_SIZE + 3 }, (_, n) => ({ id: `t${n}` }));
    const f = fakeDb({ tables: { leads: [{ id: "l" }], deals: [{ id: "d" }], tasks: many } });
    const b = await buildAccessBundle(f.db, { workspaceId: "w", requestId: "q", subjectRef: "h".repeat(64), leadId: "l" });
    expect(b.data.tasks).toHaveLength(many.length);
    expect(f.ops.filter((o) => o.table === "tasks")).toHaveLength(6);   // two queries, three requests each: two pages and the empty one
  });
  it("says so when the hashed suppression list and other users' notifications cannot be read", async () => {
    const f = fakeDb({ tables: { leads: [{ id: "l", email: "a@b.co" }] } });
    const b = await buildAccessBundle(f.db, { workspaceId: "w", requestId: "q", subjectRef: "h".repeat(64), leadId: "l" });
    expect(b.manifest.sections.find((s) => s.name === "suppression_status")?.error).toContain("server key");
    expect(b.manifest.notes.join(" ")).toContain("Notifications: only those");
  });
  it("flags dependent sections when a parent cannot be read", async () => {
    const f = fakeDb({ tables: { leads: [{ id: "l" }], conversations: { error: { code: "42501" } } } });
    const b = await buildAccessBundle(f.db, { workspaceId: "w", requestId: "q", subjectRef: "h".repeat(64), leadId: "l" });
    expect(b.manifest.sections.find((s) => s.name === "messages")?.error).toContain('"conversations" could not be read');
  });
  it("withholds an AI prompt that also names another person", async () => {
    const f = fakeDb({ tables: { leads: [{ id: "l" }], ai_audit: [{ id: "1", model: "m", prompt_redacted: "p", source_refs: [{ kind: "lead", id: "l" }, { kind: "lead", id: "other" }] }] } });
    const b = await buildAccessBundle(f.db, { workspaceId: "w", requestId: "q", subjectRef: "h".repeat(64), leadId: "l" });
    expect(b.data.ai_audit[0]).toHaveProperty("withheld");
    expect(b.data.ai_audit[0]).not.toHaveProperty("prompt_redacted");
  });
  it("streams the whole document", async () => {
    const big = { rows: Array.from({ length: 20000 }, (_, n) => `row ${n}`) };
    expect(JSON.parse(await new Response(bundleBody(big)).text())).toEqual(big);
  });
  it("every table a migration creates is declared as included, not included or not about a person", () => {
    const dir = "supabase/migrations";
    const sql = readdirSync(dir).filter((n) => n.endsWith(".sql")).map((n) => readFileSync(`${dir}/${n}`, "utf8")).join("\n");
    const created = [...sql.matchAll(/^\s*create table (?:if not exists )?public\.([a-z0-9_]+)(?!\s+partition of)\b/gim)].map((m) => m[1]);
    const declared = new Set<string>([...BUNDLE_TABLES, ...NOT_SUBJECT_TABLES, ...NOT_INCLUDED.map((x) => x.source)]);
    expect(created.length).toBeGreaterThan(80);
    expect([...new Set(created)].filter((t) => !declared.has(t) && !/_(default|p\d{6})$/.test(t))).toEqual([]);
  });
});

describe("consent capture", () => {
  it("row names the notice version and who recorded it", () => {
    expect(consentRow({ leadId: "l", purpose: "whatsapp", action: "granted", via: "manual", noticeVersion: "v7", workspaceId: "w", subjectRef: "h", recordedBy: "u", note: "phone call" })).toMatchObject({ notice_version: "v7", captured_via: "manual", recorded_by: "u", purpose: "whatsapp", action: "granted" });
  });
  it("appends a consent_log row and updates the lead flag; no delete", async () => {
    const f = fakeDb({ tables: { leads: [{ id: "l", email: "a@b.co" }] } });
    await captureConsent(f.db, "w", "u", { leadId: "l", purpose: "marketing_email", action: "withdrawn", via: "manual", noticeVersion: "v1" });
    expect(f.ops.find((o) => o.table === "consent_log")?.op).toBe("insert");
    expect(f.ops.find((o) => o.table === "leads" && o.op === "update")?.payload).toEqual({ consent_marketing: false });
    expect(f.ops.some((o) => o.op === "delete")).toBe(false);
  });
  it("a purpose without a lead flag only writes the log", async () => {
    const f = fakeDb({ tables: { leads: [{ id: "l", email: null }] } });
    await captureConsent(f.db, "w", "u", { leadId: "l", purpose: "ai_processing", action: "granted", via: "import", noticeVersion: "v1" });
    expect(f.ops.some((o) => o.table === "leads" && o.op === "update")).toBe(false);
  });
});
