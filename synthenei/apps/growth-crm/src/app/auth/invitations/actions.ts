"use server";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { acceptInvitationById, listPendingInvitations, type AcceptData } from "@/lib/auth/invitations";
import { continueAfterInvites, switchIntoWorkspace } from "@/lib/auth/actions";
import { failResult, type ActionResult } from "@/lib/actions/result";
import { safeNext } from "@/lib/auth/cookies";

/** Accept one pending invitation, then switch the session into that workspace. Returns the C7 result; the client navigates to data.to. */
export async function acceptInvitationAction(input: { id: string; next?: string | null }): Promise<ActionResult<AcceptData & { to: string }>> {
  const sb = await createSupabaseServerClient();
  if (!sb) return failResult("error", "Something went wrong. Try again.");
  const pending = await listPendingInvitations(sb);
  const r = await acceptInvitationById(sb, String(input.id ?? ""), pending);
  if (!r.ok) return r as ActionResult<AcceptData & { to: string }>;
  const to = await switchIntoWorkspace(r.data?.workspaceId ?? null, safeNext(input.next ?? null));
  if (!to) return failResult("error", "Invitation accepted, but we could not open the workspace. Sign in again.");
  return { ...r, data: { ...(r.data as AcceptData), to } };
}

/** Decline = not now: the invitation stays pending until it expires or an admin withdraws it (0037 has no decline function). */
export async function declineInvitationsAction(formData: FormData) {
  await continueAfterInvites(safeNext(formData.get("next")), String(formData.get("via") || ""));
  redirect("/login");
}
