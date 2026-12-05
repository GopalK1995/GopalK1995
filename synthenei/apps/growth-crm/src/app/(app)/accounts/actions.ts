"use server";
// Account mutations. Every action re-checks the permission on the server (role, ownership, support session).
// Demo mode never persists: the result describes what would be written and audit-logged.
import { pageCtx } from "@/lib/data/context";
import { vocabFor } from "@/lib/vertical";
import { failResult, okResult, type ActionResult } from "@/lib/actions/result";
import { allowed, deniedReason, type EngageAction } from "./_components/perms";
import { at } from "./_lib/strings";
import { createDeal } from "../pipeline/actions";

type Kind = Extract<EngageAction, "createAccount" | "editAccount" | "addContact" | "createDeal" | "logActivity" | "assignAccount" | "importCsv" | "exportCsv">;

export async function accountAction(kind: Kind, accountId: string | null, form: Record<string, string>): Promise<ActionResult> {
  const { ds, role, support, session, active } = await pageCtx();
  // P0 (5 Dec): Open deal on a venue/account page writes a real deal in the first open stage, linked to the account.
  if (!session.demo && kind === "createDeal") {
    const acc = accountId ? await ds.account(accountId) : null;
    if (!acc) return failResult("not_found", vocabFor(active.tenant).ac.a.notIn, { sub: "Nothing was changed." });
    const type = (form.plan ?? "").trim().slice(0, 80);
    const value = form.value?.trim() ? Number(form.value.replace(/[,\s₹]/g, "")) : null;
    const r = await createDeal({ name: type ? `${acc.name} · ${type}` : acc.name, value: value !== null && Number.isFinite(value) ? value : value === null ? null : NaN, close: (form.close ?? "").trim(), accountId: acc.id });
    return r.ok ? okResult(r.message.replace(/ added$/, " opened"), { sub: "It is in the first stage of the pipeline." }) : r;
  }
  // Real workspaces never get the showcase "Saved" copy: persisted kinds have their own actions below, the rest are not wired.
  if (!session.demo) return failResult("error", at(vocabFor(active.tenant))("realUnavailable"), { sub: "Nothing was changed." });
  const t = vocabFor(active.tenant).ac.a;
  const acc = accountId ? await ds.account(accountId) : null;
  if (accountId && !acc) return failResult("not_found", t.notIn, { sub: "Nothing was changed." });
  const ctx = { role, support, uid: session.uid, ownerId: acc?.ownerId };
  if (!allowed(kind, ctx)) return failResult("denied", deniedReason(kind, ctx), { sub: "Checked on the server; nothing was changed." });
  const firm = acc?.name ?? form.name ?? t.fallback;
  const demo = session.demo ? "Demo: nothing was saved." : "Saved and audit-logged.";
  const clean = (s?: string) => (s ?? "").trim().slice(0, 120);
  switch (kind) {
    case "addContact":
      if (!clean(form.name)) return failResult("invalid", "Add the contact's name first.");
      return okResult(`${clean(form.name)} (${clean(form.title) || "contact"}) added to ${firm}`, { sub: `${demo} Consent is recorded separately when they opt in.` });
    case "createDeal":
      return okResult(t.dealMsg(firm, clean(form.plan) || t.defPlan, clean(form.seats) || t.defSeats), { sub: `${demo} ${t.dealStage}` });
    case "logActivity":
      return okResult(`${clean(form.kind) || "Note"} logged on ${firm}`, { sub: demo });
    case "editAccount":
      return okResult(t.profile(firm), { sub: demo });
    case "assignAccount":
      return okResult(`${firm} reassigned`, { sub: demo });
    case "createAccount":
      if (!clean(form.name)) return failResult("invalid", t.needName);
      return okResult(t.addedProspect(clean(form.name)), { sub: `${demo} Duplicate check runs on name + district.` });
    case "importCsv":
      return okResult("CSV import opened", { sub: "Demo: upload is disabled; mapping preview only." });
    case "exportCsv":
      return okResult("Export queued (audit-logged)", { sub: "Demo: no file was generated." });
  }
}
