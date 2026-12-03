// Creating deals for real workspaces: the one path from "Converted to deal" on a lead, and the New deal button on /pipeline.
// Authorization (assertCan) happens in the actions BEFORE any of these run.
import { DbError } from "@/lib/db/errors";
import type { Page } from "@/lib/db/page";
import type { ListQuery } from "@/lib/db/repo/base";
import type { Deal, DealInput, Lead } from "@/lib/db/repo/types";
import { liveStages, pickPipeline, type Pipeline } from "@/lib/metadata/pipelines";

export interface DealStore { list(ws: string, q?: ListQuery): Promise<Page<Deal>>; create(ws: string, input: DealInput): Promise<Deal> }

/** First open stage of the requested (else default) pipeline. Config-backed placeholder stages have no database row, so they cannot hold a deal. */
export function entryStage(pipelines: Pipeline[], key?: string | null) {
  const pipe = pickPipeline(pipelines, key);
  const stage = pipe ? liveStages(pipe).find((s) => s.outcome === "open") : undefined;
  if (!pipe || !stage || stage.id.startsWith("cfg:")) throw new DbError("invalid", "invalid", { detail: "This workspace has no deal pipeline set up yet." });
  return { pipelineId: pipe.id, stageId: stage.id };
}

/** One deal per converted lead: an existing one is reused, so choosing Converted again (or retrying) never duplicates it. */
export async function ensureDealForLead(deals: DealStore, ws: string, uid: string, lead: Lead, pipelines: Pipeline[]): Promise<{ created: boolean }> {
  const existing = await deals.list(ws, { limit: 1, filters: [{ field: "leadId", op: "eq", value: lead.id }] });
  if (existing.rows.length) return { created: false };
  await deals.create(ws, {
    ...entryStage(pipelines), name: lead.firmName?.trim() || lead.fullName, leadId: lead.id,
    accountId: lead.accountId ?? null, primaryContactId: lead.contactId ?? null, ownerId: lead.ownerId ?? uid,
  } as DealInput);
  return { created: true };
}
