"use server";
// "Create workspace" from the switcher: the organisation's Owner calls create_workspace() with their own token. The function
// checks ownership again, seeds the pipeline and seats the caller as Owner of the new workspace. Demo sessions never reach it.
import { z } from "zod";
import { failResult, okResult, runAction, type ActionResult } from "@/lib/actions/result";
import { switchIntoWorkspace } from "@/lib/auth/actions";
import { requireActive } from "@/lib/auth/server";
import { assertCan } from "@/lib/authz/load";
import { dbForRequest } from "@/lib/db/client";
import { throwIfError } from "@/lib/db/errors";
import { from } from "@/lib/db/query";
import { rpcCall } from "@/lib/db/rpc";

const schema = z.object({ name: z.string().trim().min(2).max(60), region: z.string().trim().max(60).default("") });
const slugOf = (name: string): string => {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "");
  return s.length >= 2 ? s : `ws-${Date.now().toString(36)}`; // names written entirely in another script have no Latin letters
};

export async function createMyWorkspace(input: { name: string; region?: string }): Promise<ActionResult<{ path: string | null }>> {
  const p = schema.safeParse(input);
  if (!p.success) return failResult("invalid", "Enter a workspace name of 2 to 60 characters.");
  const { session, active } = await requireActive();
  if (active.support) return failResult("denied", "Not available in a support session.");
  if (session.demo) return okResult(`Would create workspace ${p.data.name}.`, { sub: "Demo: nothing was created.", data: { path: null } });
  const r = await runAction<{ path: string | null }>(async () => {
    await assertCan("org.admin");
    const db = await dbForRequest();
    const w = await from(db, "workspaces").select("tenant_id").eq("id", active.ws.uuid).maybeSingle();
    throwIfError(w.error);
    const tenant = String((w.data as { tenant_id?: string } | null)?.tenant_id ?? "");
    if (!tenant) return failResult("not_found", "Your organisation could not be read. Reload and try again.");
    const policy = await from(db, "org_admin_policies").select("max_workspaces").eq("tenant_id", tenant).maybeSingle();
    throwIfError(policy.error);
    const max = (policy.data as { max_workspaces?: number | null } | null)?.max_workspaces;
    if (max != null) {
      const own = await from(db, "workspaces").select("id").eq("tenant_id", tenant);
      throwIfError(own.error);
      if (((own.data as unknown[] | null) ?? []).length >= max) return failResult("denied", `Your plan allows ${max} workspace${max === 1 ? "" : "s"}.`);
    }
    const made = await rpcCall(db, "create_workspace", { p_tenant: tenant, p_name: p.data.name, p_slug: slugOf(p.data.name), p_region_label: p.data.region || null });
    if (made.error?.code === "23505") return failResult("invalid", "A workspace with that name already exists. Choose another name.");
    // 55000 is the seeding fault fixed by migration 0049 (ON CONFLICT against a deferrable constraint). Nothing is half-created.
    if (made.error?.code === "55000") return failResult("error", "Workspaces cannot be created yet: a pending database update (0049) is needed. Nothing was created.");
    throwIfError(made.error);
    const path = await switchIntoWorkspace(String(made.data), null);
    return okResult(`Workspace ${p.data.name} created.`, { data: { path } });
  });
  if (!r.ok && r.message.startsWith("errors.authz.")) return { ...r, message: "Only the organisation Owner can create a workspace, and the account must be able to make changes." };
  return r;
}
