// Access export bundle (DPDP right of access): everything the workspace holds about one person, as one JSON document the owner hands to the
// data principal. Built on the SIGNED-IN user's client, so RLS decides what can be read; a section that cannot be read says so in the
// manifest instead of silently shrinking the bundle. Internal plumbing columns are dropped; the person's own data is kept.
// No row cap: every query is paged until the database returns nothing more (PostgREST caps one response, so one large limit would
// truncate without saying so). Which table is covered, and why the others are not, is declared in bundle-coverage.ts and enforced by a test.
// `svc` (service role) is used only where the user's client cannot see the person's rows: other users' notifications, the hashed
// suppression list and visitor consents. Every query on either client is scoped by workspace id or by ids found inside the workspace.
import type { Db } from "@/lib/db/client";
import { from, type Qb, type QResult } from "@/lib/db/query";
import { rpcCall } from "@/lib/db/rpc";
import { NOT_INCLUDED } from "./bundle-coverage";
import { consentPager } from "./consent-lookup";
import { normaliseEmail, subjectRefOf } from "./subject";

type R = Record<string, unknown>;
type Pager = (first: number, last: number) => PromiseLike<QResult>;
export const BUNDLE_PAGE_SIZE = 1000;
const ID_CHUNK = 100;
/** Columns that are system plumbing or identify staff, not the person's data. */
const INTERNAL = new Set(["tenant_id", "workspace_id", "created_by", "ai_insight_id", "is_synthetic", "owner_id", "assignee_id", "sent_by", "recorded_by",
  "user_id", "author_id", "principal_id", "actor_id", "changed_by", "handled_by"]);
export const stripInternal = (r: R): R => Object.fromEntries(Object.entries(r).filter(([k]) => !INTERNAL.has(k)));
const stripDeep = (v: unknown): unknown => Array.isArray(v) ? v.map(stripDeep)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(stripInternal(v as R)).map(([k, x]) => [k, stripDeep(x)])) : v;
/** A row whose listed JSON columns are cleaned at every depth too. Custom-record data is the tenant's own fields and is left alone. */
const stripWith = (...cols: string[]) => (r: R): R => ({ ...stripInternal(r), ...Object.fromEntries(cols.filter((c) => c in r).map((c) => [c, stripDeep(r[c])])) });
/** Table or function not there yet (a migration the owner has not applied). */
const ABSENT = new Set(["42P01", "PGRST205", "42883", "PGRST202"]);

export interface BundleSection { name: string; count: number; error: string | null }
export interface BundleRecipient { kind: "connected_tool" | "webhook" | "ai_model"; name: string; detail: R }
export interface AccessBundle {
  manifest: {
    format: "access-bundle/v1"; generatedAt: string; workspace: string; requestId: string; subjectRef: string; leadId: string;
    sections: BundleSection[]; recipients: BundleRecipient[]; notIncluded: { source: string; reason: string }[]; notes: string[];
  };
  data: Record<string, R[]>;
}

/** Reads every page until one brings nothing this query has not already returned (so a client that ignores the range cannot loop for
 *  ever). `seen` and `out` are shared by the queries of one section, which makes the section their union. */
async function readAll(page: Pager, seen: Set<string>, out: R[]): Promise<{ code: string } | null> {
  const own = new Set<string>();
  for (let offset = 0; ;) {
    const r = await page(offset, offset + BUNDLE_PAGE_SIZE - 1);
    if (r.error) return { code: String((r.error as { code?: string }).code ?? "error") };
    const batch = (r.data as R[] | null) ?? [];
    let fresh = 0;
    for (const row of batch) {
      const key = row.id != null ? String(row.id) : JSON.stringify(row);
      if (!own.has(key)) { own.add(key); fresh++; }
      if (!seen.has(key)) { seen.add(key); out.push(row); }
    }
    if (!fresh) return null;
    offset += batch.length;
  }
}
const chunks = (ids: string[]) => Array.from({ length: Math.ceil(ids.length / ID_CHUNK) }, (_, n) => ids.slice(n * ID_CHUNK, (n + 1) * ID_CHUNK));
const uniq = (v: unknown[]): string[] => [...new Set(v.filter((x) => x != null && x !== "").map(String))];
const escLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

/** Host name only: a webhook path or query string can carry a secret. */
function hostOf(url: unknown): string {
  try { return new URL(String(url)).host || "webhook"; } catch { return "webhook"; }
}

export async function buildAccessBundle(db: Db, i: { workspaceId: string; requestId: string; subjectRef: string; leadId: string; now?: Date; svc?: Db }): Promise<AccessBundle> {
  const data: Record<string, R[]> = {}, sections: BundleSection[] = [], notes: string[] = [];
  const ws = i.workspaceId;

  interface Opts { needs?: string[]; optional?: boolean; shape?: (r: R) => R }
  /** One section from one or more queries (union by id). Rows read before a failure are kept and the section says it is incomplete. */
  const take = async (name: string, pagers: Pager[], o: Opts = {}): Promise<R[]> => {
    const rows: R[] = [], seen = new Set<string>();
    let error: string | null = null;
    for (const p of pagers) {
      try {
        const e = await readAll(p, seen, rows);
        if (e && !(o.optional && ABSENT.has(e.code))) error = `unreadable (${e.code})`;
      } catch { error = "unreadable"; }
    }
    const parent = (o.needs ?? []).find((n) => sections.some((s) => s.name === n && s.error));
    if (!error && parent) error = `may be incomplete because "${parent}" could not be read`;
    data[name] = rows.map((r) => (o.shape ?? stripInternal)(r));
    sections.push({ name, count: rows.length, error });
    return rows;
  };
  /** A paged select scoped to the workspace, in a stable order. */
  const q = (table: string, cols: string, where: (b: Qb) => Qb, orderBy: string[] = ["id"], client: Db = db): Pager =>
    (a, b) => orderBy.reduce((x, c) => x.order(c, { ascending: true }), where(from(client, table).select(cols).eq("workspace_id", ws))).range(a, b);
  /** The same, split over an id list so the request URL stays short. No ids, no query. */
  const byIds = (table: string, cols: string, col: string, list: string[], x: { where?: (b: Qb) => Qb; orderBy?: string[]; client?: Db } = {}): Pager[] =>
    chunks(list).map((part) => q(table, cols, (b) => (x.where ? x.where(b.in(col, part)) : b.in(col, part)), x.orderBy, x.client));
  const ids = (rows: R[], col = "id") => uniq(rows.map((r) => r[col]));
  const byTime = (col: string) => ({ orderBy: [col, "id"] });

  // Who is this person: the linked lead, their contact, and any other lead or contact under the same email address.
  const first: R[] = [];
  try { await readAll(q("leads", "*", (b) => b.eq("id", i.leadId)), new Set(), first); } catch { /* reported by the lead section below */ }
  const linked = first.find((r) => String(r.id) === i.leadId) ?? first[0];
  const emailOf = (r: R | undefined) => (typeof r?.email === "string" ? normaliseEmail(r.email) : "");
  const email = emailOf(linked);
  const contacts = await take("contact", [
    ...byIds("contacts", "*", "id", uniq([linked?.contact_id])),
    ...(email ? [q("contacts", "*", (b) => b.ilike("email", escLike(email)))] : []),
  ]);
  const leads = await take("lead", [
    q("leads", "*", (b) => b.eq("id", i.leadId)),
    ...(email ? [q("leads", "*", (b) => b.ilike("email", escLike(email)))] : []),
    ...byIds("leads", "*", "contact_id", ids(contacts)),
  ]);
  const leadIds = uniq([i.leadId, ...ids(leads)]), contactIds = uniq([linked?.contact_id, ...ids(contacts)]);
  const people = uniq([...leadIds, ...contactIds]);
  const emails = uniq([...leads, ...contacts].map(emailOf));
  const refs = uniq([i.subjectRef, ...emails.map(subjectRefOf)]);
  const names = uniq([...leads, ...contacts].map((r) => String(r.full_name ?? "").trim())).filter((n) => n.length >= 4 && !/^erased /i.test(n));
  const who = { needs: ["lead", "contact"] };

  await take("accounts", byIds("accounts", "id, name, city, district, state, address_line, website, created_at", "id", uniq([...leads, ...contacts].map((r) => r.account_id))), who);
  const deals = await take("deals", [...byIds("deals", "*", "lead_id", leadIds), ...byIds("deals", "*", "primary_contact_id", contactIds)], who);
  const dealIds = ids(deals);
  await take("deal_stage_history", byIds("deal_stage_history", "id, deal_id, from_stage_id, to_stage_id, changed_at", "deal_id", dealIds), { needs: ["deals"] });
  await take("activities", [
    ...byIds("activities", "*", "lead_id", leadIds, byTime("created_at")),
    ...byIds("activities", "*", "contact_id", contactIds, byTime("created_at")),
    ...byIds("activities", "*", "deal_id", dealIds, byTime("created_at")),
  ], { needs: ["deals"] });
  const tasks = await take("tasks", [...byIds("tasks", "*", "lead_id", leadIds), ...byIds("tasks", "*", "deal_id", dealIds)], { needs: ["deals"] });
  const convs = await take("conversations", [...byIds("conversations", "*", "lead_id", leadIds), ...byIds("conversations", "*", "contact_id", contactIds)], who);
  const convIds = ids(convs);
  const messages = await take("messages", byIds("messages", "*", "conversation_id", convIds, byTime("created_at")), { needs: ["conversations"] });
  const internal = messages.filter((m) => m.is_internal_note === true).length;
  if (internal) notes.push(`${internal} message(s) are internal staff notes (is_internal_note). Review them before handing the file over.`);

  const CONSENT = "id, lead_id, purpose, action, notice_version, captured_via, occurred_at, note";
  await take("consent_log", [
    ...refs.map((ref) => consentPager(db, ws, ref, CONSENT)),
    ...byIds("consent_log", CONSENT, "lead_id", leadIds, byTime("occurred_at")),
  ], who);
  const events = await take("lead_events", byIds("lead_events", "*", "lead_id", leadIds, byTime("occurred_at")), who);
  const anonIds = ids(events, "anon_id");
  await take("anonymous_events", byIds("lead_events", "*", "anon_id", anonIds, { where: (b) => b.is("lead_id", null) }), { needs: ["lead_events"] });
  await take("visitor_consents", byIds("visitor_consents", "anon_id, purpose, granted_at, withdrawn_at, notice_version", "anon_id", anonIds, { orderBy: ["anon_id"], client: i.svc }), { needs: ["lead_events"], optional: true });

  // Custom-object records linked to the person, either direction.
  const LINK = "id, from_type, from_id, to_type, to_id, relation";
  const links = await take("record_links", [
    ...byIds("record_links", LINK, "from_id", people, { where: (b) => b.in("from_type", ["lead", "contact"]) }),
    ...byIds("record_links", LINK, "to_id", people, { where: (b) => b.in("to_type", ["lead", "contact"]) }),
  ], who);
  const recIds = uniq(links.flatMap((l) => [l.from_id, l.to_id])).filter((x) => !people.includes(x));
  const records = await take("records", byIds("records", "id, object_type_id, title, data, created_at, updated_at", "id", recIds, { where: (b) => b.is("deleted_at", null) }), { needs: ["record_links"] });

  const PAY = "id, provider, amount_paise, refunded_paise, currency, status, paid_at, created_at";
  await take("payments", [...byIds("payments", PAY, "lead_id", leadIds), ...byIds("payments", PAY, "deal_id", dealIds), ...byIds("payments", PAY, "record_id", recIds)], { needs: ["deals", "record_links"] });
  await take("calendar_events", byIds("calendar_events", "id, starts_at, ends_at, title, status", "object_id", people, { where: (b) => b.in("object_type", ["lead", "contact"]) }), who);
  const REQ = "id, kind, received_at, due_at, status, completed_at";
  await take("privacy_requests", [...byIds("privacy_requests", REQ, "subject_ref", refs), ...byIds("privacy_requests", REQ, "lead_id", leadIds)]);

  const subjectIds = uniq([...people, ...dealIds, ...convIds, ...ids(tasks), ...ids(records)]);
  const about = { needs: ["lead", "contact", "deals", "conversations", "tasks", "records"] };
  await take("comments", byIds("comments", "id, object_type, object_id, body, created_at, edited_at", "object_id", subjectIds, { where: (b) => b.is("deleted_at", null) }), about);
  await take("notifications", byIds("notifications", "id, kind, object_type, object_id, title, body, created_at", "object_id", subjectIds, { client: i.svc }), about);
  if (!i.svc) notes.push("Notifications: only those addressed to the person who downloaded this file could be read.");
  const subjectEvents = await take("events", byIds("events", "id, type, object_type, object_id, actor_kind, data, occurred_at", "object_id", subjectIds, byTime("occurred_at")), { ...about, shape: stripWith("data") });
  const eventIds = ids(subjectEvents);
  await take("agent_runs", byIds("agent_runs", "id, event_id, status, steps, created_at, finished_at", "event_id", eventIds), { needs: ["events"], shape: stripWith("steps") });
  await take("audit_log", byIds("audit_log", "id, action, table_name, row_id, summary, source, changes, occurred_at", "row_id", subjectIds, byTime("occurred_at")),
    { ...about, shape: stripWith("changes") });

  // AI processing: stored insights, and the AI audit rows that name one of this person's records or produced one of those insights.
  const insights = await take("ai_insights", [
    ...byIds("ai_insights", "*", "lead_id", leadIds), ...byIds("ai_insights", "*", "deal_id", dealIds), ...byIds("ai_insights", "*", "conversation_id", convIds),
  ], { needs: ["deals", "conversations"], shape: stripWith("output_json") });
  const AI = "id, feature, model, at, prompt_redacted, tool_calls, output_excerpt, source_refs";
  const refKinds: [string, string[]][] = [["lead", leadIds], ["contact", contactIds], ["deal", dealIds], ["conversation", convIds]];
  const aiAudit = await take("ai_audit", [
    ...byIds("ai_audit", AI, "ai_insight_id", ids(insights)),
    ...refKinds.flatMap(([kind, list]) => list.map((id) => q("ai_audit", AI, (b) => b.contains("source_refs", JSON.stringify([{ kind, id }]))))),
  ], {
    needs: ["ai_insights"],
    // A prompt that also names another person is withheld: their data is not this requester's to receive.
    shape: (r) => {
      const named = (Array.isArray(r.source_refs) ? r.source_refs : []) as R[];
      const others = named.some((x) => (x.kind === "lead" || x.kind === "contact") && !people.includes(String(x.id)));
      return others ? { id: r.id, feature: r.feature, model: r.model, at: r.at, withheld: "prompt and output also concern another person" } : stripWith("tool_calls")(r);
    },
  });

  // Suppression (do-not-mail) list: rows still holding the address or linked to the lead, plus a yes/no check of the hashed list.
  const SUP = "id, email, reason, source, created_at";
  await take("email_suppressions", [...byIds("email_suppressions", SUP, "lead_id", leadIds), ...byIds("email_suppressions", SUP, "email", emails)], who);
  const status: R[] = [];
  let statusError: string | null = i.svc || !emails.length ? null : "unreadable (the hashed list needs the server key)";
  if (i.svc) for (const address of emails) {
    try {
      const r = await rpcCall(i.svc, "suppression_check", { p_workspace: ws, p_email: address });
      if (!r.error) status.push({ email: address, onDoNotMailList: r.data === true });
      else if (!ABSENT.has(String(r.error.code ?? ""))) statusError = `unreadable (${r.error.code ?? "error"})`;
    } catch { statusError = "unreadable"; }
  }
  data.suppression_status = status;
  sections.push({ name: "suppression_status", count: status.length, error: statusError });

  const reviews = await take("reviews", names.map((n) => q("reviews", "id, rating, review_text, author_name, reviewed_at, external_reply, external_reply_at", (b) => b.ilike("author_name", escLike(n)))), who);
  if (reviews.length) notes.push("Reviews are matched by exact author name only. Check that they were written by this person.");

  // Recipients: where this workspace sends data, from what the system itself records.
  const extLinks = await take("external_links", byIds("external_links", "id, integration_id, external_object, external_id, local_table, last_synced_at, direction", "local_id", subjectIds), about);
  const tools = await take("connected_tools", [q("integrations", "id, connector_id, label, category, direction, status", (b) => b)]);
  const hooks = await take("webhook_endpoints", [q("webhook_endpoints", "id, url, active, event_types", (b) => b)], { shape: (r) => ({ id: r.id, host: hostOf(r.url), active: r.active, event_types: r.event_types }) });
  const hookIds = ids(hooks);
  // webhook_deliveries has no workspace column: it is scoped by this workspace's endpoint ids and the person's event ids.
  const deliveries = await take("webhook_deliveries", (hookIds.length ? chunks(eventIds) : []).map((part): Pager => (a, b) =>
    from(db, "webhook_deliveries").select("id, endpoint_id, event_id, event_type, status, created_at").in("endpoint_id", hookIds).in("event_id", part).order("id", { ascending: true }).range(a, b)),
    { needs: ["events", "webhook_endpoints"] });
  const recipients: BundleRecipient[] = [
    ...tools.map((t): BundleRecipient => ({ kind: "connected_tool", name: String(t.label ?? t.connector_id ?? "connected tool"), detail: {
      connector: t.connector_id, category: t.category, direction: t.direction, status: t.status, holdsRecordOfThisPerson: extLinks.some((l) => l.integration_id === t.id),
    } })),
    ...hooks.map((h): BundleRecipient => ({ kind: "webhook", name: hostOf(h.url), detail: { active: h.active, deliveriesAboutThisPerson: deliveries.filter((d) => d.endpoint_id === h.id).length } })),
    ...uniq([...insights, ...aiAudit].map((r) => r.model)).map((m): BundleRecipient => ({ kind: "ai_model", name: m, detail: {} })),
  ];

  return {
    manifest: {
      format: "access-bundle/v1", generatedAt: (i.now ?? new Date()).toISOString(), workspace: ws, requestId: i.requestId, subjectRef: i.subjectRef, leadId: i.leadId, sections,
      recipients, notIncluded: NOT_INCLUDED,
      notes: [
        "Only data held in this workspace is included. Copies in connected tools (email provider, CRM sync, ad platforms) are not part of this bundle.",
        "Embeddings and other derived search data are not listed: they are generated from the records above and deleted with them.",
        "The recipients list shows connected tools, outbound webhooks and AI models recorded in this workspace. It is not a register of sub-processors (hosting, database and other service providers).",
        "Soft-deleted comments and custom records are not listed. Rows the downloader's role is not allowed to see are not listed.",
        ...notes,
        ...sections.filter((s) => s.error).map((s) => (s.error!.startsWith("unreadable") ? `Section "${s.name}" could not be read completely.` : `Section "${s.name}" ${s.error}.`)),
      ],
    },
    data,
  };
}

/** The bundle as a streamed JSON body: it has no row cap, so it must not depend on a buffered response size limit. */
export function bundleBody(bundle: unknown): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(JSON.stringify(bundle, null, 2));
  let at = 0;
  return new ReadableStream({
    pull(c) {
      if (at >= bytes.length) { c.close(); return; }
      c.enqueue(bytes.subarray(at, (at += 64 * 1024)));
    },
  });
}
