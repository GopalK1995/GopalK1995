"use server";
// Honest activity logging for click-to-call / WhatsApp (AUD-094). A click only proves the dialler or chat was OPENED, so the
// timeline row says exactly that ("Call started", "WhatsApp opened"): no outcome, no duration, no direction, and it does NOT
// stop the first-response SLA clock (only a logged call outcome or a real message does). Demo sessions write nothing.
import { pageCtx } from "@/lib/data/context";
import { assertCan } from "@/lib/authz/load";
import { can } from "@/lib/auth/roles";
import { failResult, okResult, runAction, type ActionResult } from "@/lib/actions/result";
import { leadsRepo } from "@/lib/db/repo/leads";
import { activitiesRepo } from "@/lib/db/repo/activities";
import type { ActivityInput } from "@/lib/db/repo/types";
import { DbError } from "@/lib/db/errors";
import { ownsOrManages } from "./_lib/sales";
import type { ContactChannel } from "@/lib/contact-links";

const CONTACT_CLICK_SUBJECT: Record<ContactChannel, string> = { call: "Call started (dialler opened)", whatsapp: "WhatsApp opened (chat window opened, no message sent from the CRM)" };

export async function logContactOpened(leadId: string, channel: ContactChannel): Promise<ActionResult> {
  if (channel !== "call" && channel !== "whatsapp") return failResult("invalid", "Unknown channel.");
  if (typeof leadId !== "string" || !leadId) return failResult("invalid", "Missing lead.");
  const ctx = await pageCtx();
  if (!can("workLeads", { role: ctx.role, support: ctx.support })) return failResult("denied", "Not logged: your role cannot log activity.");
  if (ctx.session.demo) {
    const lead = await ctx.ds.lead(leadId);
    if (!lead || !ownsOrManages(ctx.role, ctx.session.uid, lead.ownerId)) return failResult("denied", "Not logged: this lead is not yours.");
    return okResult("Demo workspace: nothing was saved.");
  }
  return runAction(async () => {
    const lead = await leadsRepo.get(ctx.active.ws.uuid, leadId);
    if (!lead) throw new DbError("not_found", "not_found");
    await assertCan("activities.write", { type: "lead", id: lead.id, workspaceId: ctx.active.ws.id, ownerId: lead.ownerId });
    await activitiesRepo.create(ctx.active.ws.uuid, {
      kind: channel, leadId: lead.id, ownerId: ctx.session.uid, subject: CONTACT_CLICK_SUBJECT[channel], doneAt: new Date().toISOString(), source: "manual",
    } as ActivityInput);
    return okResult(channel === "call" ? "Call start logged" : "WhatsApp open logged");
  });
}
