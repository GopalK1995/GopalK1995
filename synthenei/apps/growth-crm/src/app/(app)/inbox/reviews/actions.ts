"use server";
// Reviews page actions. Import: integrations.manage (owner/admin, never a support session) plus inbox.reply, which RLS requires for the
// insert; written on the signed-in user's client into the active workspace only. Listing pick: integrations.manage. Nothing is written
// to Google; the pick only reads the listings the connected user manages.
import "@/lib/connectors/all";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failResult, okResult, runAction, type ActionResult } from "@/lib/actions/result";
import { actorFromPrincipal, audit } from "@/lib/audit/record";
import { assertCan } from "@/lib/authz/load";
import { requestRuntime } from "@/lib/connectors/core/runtime";
import { listGbpLocations, selectGbpLocation } from "@/lib/connectors/google/business-profile/select";
import { throwIfError } from "@/lib/db/errors";
import { from } from "@/lib/db/query";
import { getT } from "@/i18n/server";
import { enqueue } from "@/lib/jobs/registry";
import { MAX_IMPORT_BYTES, parseReviewImport, type ImportRow, type RowProblem } from "@/lib/reviews/import";
import { manageCtx, type IntCtx } from "../../integrations/_lib/ctx";

const CHUNK = 100;
const textSchema = z.string().max(MAX_IMPORT_BYTES);

export interface ImportReport {
  fresh: number; duplicates: number; rejected: number; problems: { rowNo: number; reason: RowProblem }[];
  sample: { rating: number; author: string | null; text: string | null; reviewedAt: string | null }[];
}

async function importCtx() {
  const c = await manageCtx();
  await assertCan("inbox.reply");
  return c;
}

/** Parses and removes rows this workspace already imported. */
async function plan(c: IntCtx, input: string) {
  const t = await getT("reviews");
  const p = parseReviewImport(input);
  if (!p.ok) return { ok: false as const, message: t(`imp.file.${p.code}`) };
  const known = new Set<string>();
  if (!c.demo) {
    for (let i = 0; i < p.rows.length; i += CHUNK) {
      const r = await from(c.db!, "reviews").select("external_id").eq("workspace_id", c.ws).is("integration_id", null).in("external_id", p.rows.slice(i, i + CHUNK).map((x) => x.externalId));
      throwIfError(r.error);
      for (const row of (r.data as { external_id: string }[] | null) ?? []) known.add(row.external_id);
    }
  }
  const fresh: ImportRow[] = p.rows.filter((r) => !known.has(r.externalId));
  const report: ImportReport = {
    fresh: fresh.length, duplicates: p.repeated + (p.rows.length - fresh.length), rejected: p.rejected.length, problems: p.rejected.slice(0, 10),
    sample: fresh.slice(0, 5).map((r) => ({ rating: r.rating, author: r.author, text: r.text?.slice(0, 160) ?? null, reviewedAt: r.reviewedAt })),
  };
  return { ok: true as const, fresh, report };
}

/** Dry run: what an import of this text would do. Writes nothing. */
export async function checkReviewImport(input: string): Promise<ActionResult<ImportReport>> {
  return runAction<ImportReport>(async () => {
    const text = textSchema.parse(input), c = await importCtx();
    const p = await plan(c, text);
    return p.ok ? okResult("", { data: p.report }) : failResult("invalid", p.message);
  });
}

export async function importReviews(input: string): Promise<ActionResult<ImportReport>> {
  return runAction<ImportReport>(async () => {
    const text = textSchema.parse(input), c = await importCtx(), t = await getT("reviews");
    const p = await plan(c, text);
    if (!p.ok) return failResult("invalid", p.message);
    if (c.demo) return failResult("invalid", t("imp.demo"));
    if (!p.fresh.length) return okResult(t("imp.nothing"), { data: p.report });
    // Audit first: audit or nothing.
    await audit(actorFromPrincipal(c.principal), { action: "google_business.reviews_imported", summary: `Importing ${p.fresh.length} reviews from a file or pasted rows`, object: { table: "workspaces", id: c.ws }, detail: { rows: p.fresh.length, duplicates: p.report.duplicates, rejected: p.report.rejected } });
    for (let i = 0; i < p.fresh.length; i += CHUNK) {
      const r = await from(c.db!, "reviews").insert(p.fresh.slice(i, i + CHUNK).map((x) => ({
        tenant_id: c.tenant, workspace_id: c.ws, integration_id: null, external_id: x.externalId,
        rating: x.rating, author_name: x.author, review_text: x.text, reviewed_at: x.reviewedAt, external_reply: x.reply,
      })));
      throwIfError(r.error);
    }
    revalidatePath("/inbox/reviews");
    return okResult(t("imp.done", { count: p.fresh.length }), { data: p.report });
  });
}

const runtimeFor = (c: IntCtx) => requestRuntime(async (e) => {
  await audit(actorFromPrincipal(c.principal), { action: e.action, summary: e.summary, object: { table: "integrations", id: e.connectionId }, detail: e.detail });
});
const id = z.string().min(1).max(64);
export interface ListingChoice { account: string; location: string; title: string }

async function pickFail<T = undefined>(code: string) {
  const t = await getT("reviews");
  return failResult<T>("invalid", t(code === "token_rejected" ? "err.token_rejected" : code === "not_connected" || code === "not_found" ? "err.not_connected" : "gbp.refused"));
}

export async function listListings(connectionId: string): Promise<ActionResult<ListingChoice[]>> {
  return runAction<ListingChoice[]>(async () => {
    const cid = id.parse(connectionId), c = await manageCtx();
    if (c.demo) return pickFail<ListingChoice[]>("not_connected");
    try {
      const r = await listGbpLocations(await runtimeFor(c), { uid: c.uid, tenantId: c.tenant, workspaceId: c.ws }, cid);
      if (!r.ok) return pickFail<ListingChoice[]>(r.code);
      return okResult("", { data: r.value.map((l) => ({ account: l.account, location: l.location, title: l.title })) });
    } catch (e) { console.error("[reviews] list listings", e instanceof Error ? e.message : "failed"); return pickFail<ListingChoice[]>("refused"); }
  });
}

export async function chooseListing(connectionId: string, account: string, location: string): Promise<ActionResult> {
  return runAction(async () => {
    const i = z.object({ cid: id, account: id, location: id }).parse({ cid: connectionId, account, location });
    const c = await manageCtx(), t = await getT("reviews");
    if (c.demo) return pickFail("not_connected");
    try {
      const r = await selectGbpLocation(await runtimeFor(c), { uid: c.uid, tenantId: c.tenant, workspaceId: c.ws }, i.cid, i);
      if (!r.ok) return pickFail(r.code);
      await enqueue("connector_sync", "connector.sync", { connection_id: i.cid, stream: "reviews", trigger: "manual", started_by: c.uid, dedupe: `reviews:${i.cid}:${Date.now()}` }, { tenantId: c.tenant });
      revalidatePath("/inbox/reviews");
      return okResult(t("gbp.chosen", { name: r.value.title }));
    } catch (e) { console.error("[reviews] choose listing", e instanceof Error ? e.message : "failed"); return pickFail("refused"); }
  });
}
