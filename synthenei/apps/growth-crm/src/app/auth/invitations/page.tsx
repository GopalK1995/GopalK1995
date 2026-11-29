import { listPendingInvitations } from "@/lib/auth/invitations";
import { ROLE_LABEL } from "@/lib/auth/roles";
import { safeNext } from "@/lib/auth/cookies";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/components/ui/submit-button";
import { AuthAlert, AuthShell } from "../_shell";
import { getT, pageTitle } from "@/i18n/server";
import { AcceptCard } from "./accept-card";
import { declineInvitationsAction } from "./actions";

export const generateMetadata = pageTitle("acceptInvite");

/** Signed-in people with pending invitations (migration 0037) choose to accept or decline here. Before 0037 the list is empty. */
export default async function Invitations({ searchParams }: { searchParams: Promise<{ next?: string; via?: string }> }) {
  const sp = await searchParams;
  const t = await getT("auth");
  const sb = await createSupabaseServerClient();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  if (!sb || !user) return <AuthShell back={t("shell.backToSignIn")} title={t("invitations.title")}><AuthAlert>{t("invitations.signInFirst")}</AuthAlert></AuthShell>;
  const list = await listPendingInvitations(sb);
  if (!list.length) return <AuthShell back={t("shell.backToSignIn")} title={t("invitations.title")}><AuthAlert tone="info">{t("invitations.none")}</AuthAlert></AuthShell>;
  const next = safeNext(sp.next) ?? "";
  const labels = { invited: "", accept: t("invitations.accept"), accepting: t("invitations.accepting"), error: t("invitations.error") };
  return (
    <AuthShell back={t("shell.backToSignIn")} title={t("invitations.title")} lead={t("invitations.lead")}>
      <div className="space-y-3">
        {list.map((i) => (
          <AcceptCard key={i.id} id={i.id} next={next} labels={labels}
            text={t("invitations.invitedAs", { workspace: i.workspaceName || i.tenantName, role: ROLE_LABEL[i.role as keyof typeof ROLE_LABEL] ?? i.role })} />
        ))}
      </div>
      <form action={declineInvitationsAction} className="mt-4">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="via" value={sp.via ?? ""} />
        <SubmitButton variant="secondary" size="lg" className="w-full" pendingLabel={t("invitations.declining")}>{t("invitations.decline")}</SubmitButton>
      </form>
      <p className="mt-2 text-[12px] text-ink-3">{t("invitations.declineNote")}</p>
    </AuthShell>
  );
}
