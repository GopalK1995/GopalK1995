"use server";
// Deal stage moves (spec 5 /pipeline, 10.3 "Move deal stage", "Mark Won / Lost"). CONTRACTS C7 pattern:
// assertCan (record-level, rep scope = own), version-guarded write through the deals repository, triggers write
// stage history, events and audit. Demo sessions keep today's validation and "nothing was saved" results and
// never touch Supabase.
import { revalidatePath } from "next/cache";
import { pageCtx } from "@/lib/data/context";
import { can } from "@/lib/auth/roles";
import { assertCan } from "@/lib/authz/load";
import { vocabFor } from "@/lib/vertical";
import { inr } from "@/lib/format";
import type { DealStage } from "@/lib/data/types";
import { dealsRepo } from "@/lib/db/repo/deals";
import { missingRequired, pickPipeline, requiredFieldLabel, viewOfDeal, viewOfDealRow } from "@/lib/metadata/pipelines";
import { loadPipelines } from "@/lib/metadata/pipelines-load";
import { PT } from "@/lib/metadata/pipelines-strings";
import { failResult, okResult, runAction, type ActionResult } from "@/lib/actions/result";
import { getLocale } from "@/i18n/server";
import { ownsOrManages } from "../leads/_lib/sales";
import { fill, pipelineLabels } from "./_lib/labels";
import { persistMove } from "./_lib/move";
import { entryStage } from "./_lib/create";
import type { DealInput } from "@/lib/db/repo/types";
import { sliceGraphemes } from "@/lib/text";

export type WonInput = { plan: string; seats: number; value: number; start: string };
export type LostInput = { reason: string; competitor?: string };
export type MoveData = { version: number; stage: DealStage };

export async function moveDeal(dealId: string, to: DealStage, extra?: { won?: WonInput; lost?: LostInput }, expectedVersion?: number): Promise<ActionResult<MoveData>> {
  return runAction<MoveData>(async () => {
    const ctx = await pageCtx();
    const v = vocabFor(ctx.active.tenant), a = v.pl.a, PLANS = v.pl.plans, LOST_REASONS = v.lost.map(([key, label]) => ({ key, label }));
    const L = pipelineLabels(await getLocale(), { deal: v.n.deal.one, deals: v.n.deal.many });
    const demo = ctx.session.demo;

    // Same guards in both modes, so a real session cannot do what a demo session is refused.
    // Stages are data: the target must be a live stage of the deal's own pipeline (default pipeline when the deal has none).
    const pipelines = await loadPipelines(ctx, "deal");
    if (demo && !can("moveDeals", { role: ctx.role, support: ctx.support })) {
      return failResult("denied", ctx.support ? "Not available in a support session." : a.roleCant(v.role[ctx.role]));
    }
    if (!demo) await assertCan("deals.move"); // list-level; the record-level check follows once the deal is loaded

    const deal = (await ctx.ds.deals()).find((d) => d.id === dealId);
    if (!deal) return failResult("not_found", a.notFound);
    if (demo && !ownsOrManages(ctx.role, ctx.session.uid, deal.ownerId)) return failResult("denied", a.ownOnly);
    const pipe = pipelines.find((p) => p.key === deal.pipeline) ?? pickPipeline(pipelines, null);
    const target = pipe?.stages.find((s) => s.key === to && !s.archived);
    if (!target) return failResult("invalid", "Unknown stage.");
    const toLabel = target.name.en;
    if (deal.stage === to) return failResult("invalid", `Already in ${toLabel}.`);

    let okMsg: string, okSub: string;
    if (target.outcome === "won") {
      const w = extra?.won;
      if (!w || !(PLANS as readonly string[]).includes(w.plan)) return failResult("invalid", a.wonNeedsPlan);
      if (!Number.isInteger(w.seats) || w.seats < 1 || w.seats > 500) return failResult("invalid", a.seatsMax);
      if (!Number.isFinite(w.value) || w.value <= 0) return failResult("invalid", a.needValue);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(w.start)) return failResult("invalid", "Won needs a start date.");
      okMsg = a.wonMsg(deal.name, inr(w.value), w.seats, w.plan);
      okSub = "Demo workspace: the forecast updates for this session only; nothing was saved.";
    } else if (target.outcome === "lost") {
      const reason = LOST_REASONS.find((r) => r.key === extra?.lost?.reason);
      if (!reason) return failResult("invalid", "Lost needs a reason.");
      const comp = extra?.lost?.competitor?.trim();
      okMsg = `${deal.name} marked Lost: ${reason.label}${comp ? ` (${sliceGraphemes(comp, 40)})` : ""}`;
      okSub = "The reason feeds win/loss analysis. Demo workspace: nothing was saved.";
    } else {
      okMsg = `${deal.name} moved to ${toLabel}`;
      okSub = "Stage history and the audit log record the move. Demo workspace: nothing was saved.";
    }
    // Fields the target stage requires must be filled before the record enters it (the Won form supplies value, quantity and date).
    const given = { value: extra?.won?.value, seats: extra?.won?.seats, expected_close: extra?.won?.start };
    const refuse = (view: ReturnType<typeof viewOfDeal>) => {
      const miss = missingRequired(target.requiredFields, view, given);
      return miss.length ? failResult("invalid", PT.requiredMissing(toLabel, miss.map((k) => requiredFieldLabel("deal", k))), { issues: [{ path: "requiredFields", message: miss.join(",") }] }) : null;
    };
    if (demo) {
      const missing = target.requiredFields.length ? refuse(viewOfDeal(deal, (await ctx.ds.leads()).find((l) => l.id === deal.leadId)?.nextActionAt ?? null)) : null;
      if (missing) return missing;
      return okResult(okMsg, { sub: okSub, data: { version: expectedVersion ?? 0, stage: to } });
    }

    // Real session: record-level check (rep scope = own), then the version-guarded write.
    const p = await assertCan("deals.move", { type: "deal", id: deal.id, workspaceId: ctx.active.ws.id, ownerId: deal.ownerId });
    void p;
    if (typeof expectedVersion !== "number") return failResult("conflict", L.missingVersion);
    if (target.requiredFields.length) {
      const row = await dealsRepo.get(ctx.active.ws.uuid, deal.id);
      if (!row) return failResult("not_found", a.notFound);
      const missing = refuse(viewOfDealRow(row as unknown as Record<string, unknown>));
      if (missing) return missing;
    }
    const saved = await persistMove(dealsRepo, { ws: ctx.active.ws.uuid, id: deal.id, to, outcome: target.outcome, expectedVersion, extra });
    revalidatePath("/pipeline");
    return okResult(okMsg, { sub: fill(L.savedSub), data: { version: saved.version, stage: to } });
  });
}

export type NewDealInput = { name: string; value: number | null; close: string; pipeline?: string | null; accountId?: string | null };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** New deal from the pipeline page: lands in the first open stage of the shown pipeline, owned by the caller. */
export async function createDeal(input: NewDealInput): Promise<ActionResult<{ id: string }>> {
  return runAction<{ id: string }>(async () => {
    const ctx = await pageCtx();
    const noun = vocabFor(ctx.active.tenant).n.deal.one;
    if (ctx.session.demo && !can("moveDeals", { role: ctx.role, support: ctx.support })) return failResult("denied", `Your role cannot add a ${noun}.`);
    if (!ctx.session.demo) await assertCan("deals.write", { type: "deal", id: "", workspaceId: ctx.active.ws.id, ownerId: ctx.session.uid });
    const name = String(input.name ?? "").trim();
    if (name.length < 2 || name.length > 200) return failResult("invalid", "Enter a name of 2 to 200 characters.");
    if (input.value !== null && (!Number.isFinite(input.value) || input.value < 0 || input.value > 1e12)) return failResult("invalid", "Value must be zero or more.");
    if (input.close && !/^\d{4}-\d{2}-\d{2}$/.test(input.close)) return failResult("invalid", "Pick a valid expected close date.");
    if (input.accountId && !UUID_RE.test(input.accountId)) return failResult("invalid", "That record is not in this workspace.");
    if (ctx.session.demo) return okResult(`${name} added`, { sub: "Demo workspace: nothing was saved." });
    const row = await dealsRepo.create(ctx.active.ws.uuid, {
      ...entryStage(await loadPipelines(ctx, "deal"), input.pipeline), name, ownerId: ctx.session.uid, valueInr: input.value ?? 0, expectedCloseOn: input.close || null,
      ...(input.accountId ? { accountId: input.accountId } : {}),
    } as DealInput);
    revalidatePath("/pipeline");
    if (input.accountId) { revalidatePath(`/accounts/${input.accountId}`); revalidatePath("/accounts"); }
    return okResult(`${name} added`, { data: { id: row.id } });
  });
}
