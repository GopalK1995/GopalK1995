import { acceptInvite, signOutAndContinue } from "@/lib/auth/actions";
import { safeNext } from "@/lib/auth/cookies";
import { signedInEmail } from "@/lib/auth/leave";
import { SubmitButton } from "@/components/ui/submit-button";
import { AuthAlert, AuthShell } from "../_shell";
import { getT, pageTitle } from "@/i18n/server";
import { SessionInvite } from "./session-invite";

export const generateMetadata = pageTitle("acceptInvite");

/** The emailed link opens here. The token is only spent when the person presses the button, so mail scanners cannot use it up.
 *  If someone is already signed in, the page says so and signs them out only on request: a link never falls through to their session. */
export default async function AcceptInvite({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string; next?: string; link?: string; then?: string }> }) {
  const sp = await searchParams;
  const t = await getT("auth");
  const who = await signedInEmail();
  const signedIn = who ? t("invite.signedIn", { email: who }) : "";
  const shell = (title: string, children: React.ReactNode, lead?: string) => <AuthShell back={t("shell.backToSignIn")} title={title} lead={lead}>{children}</AuthShell>;
  if (sp.link === "expired") return shell(t("setPassword.expiredTitle"), <><AuthAlert>{t("setPassword.expired")}</AuthAlert>{who && <AuthAlert tone="info">{t("invite.stillSignedIn", { email: who })}</AuthAlert>}</>);
  const then = safeNext(sp.then);
  if (then?.startsWith("/auth/callback?")) return shell(t("invite.switchTitle"), (
    <form action={signOutAndContinue} className="space-y-3">
      {who && <AuthAlert tone="info">{signedIn}</AuthAlert>}
      <input type="hidden" name="then" value={then} />
      <SubmitButton variant="primary" size="lg" className="w-full" pendingLabel={t("invite.accepting")}>{t("invite.signOutContinue")}</SubmitButton>
    </form>
  ));
  const accept = t(who ? "invite.signOutContinue" : "invite.accept");
  if (!sp.token_hash) return shell(t("invite.title"), <SessionInvite signedIn={who} labels={{ accept, accepting: t("invite.accepting"), incomplete: t("invite.incomplete"), expired: t("setPassword.expired"), signedIn }} />, t("invite.lead"));
  return shell(t("invite.title"), (
    <form action={acceptInvite} className="space-y-3">
      {who && <><AuthAlert tone="info">{signedIn}</AuthAlert><input type="hidden" name="switch" value="1" /></>}
      <input type="hidden" name="token_hash" value={sp.token_hash} />
      <input type="hidden" name="type" value={sp.type === "recovery" ? "recovery" : "invite"} />
      <input type="hidden" name="next" value={safeNext(sp.next) ?? ""} />
      <SubmitButton variant="primary" size="lg" className="w-full" pendingLabel={t("invite.accepting")}>{accept}</SubmitButton>
    </form>
  ), t("invite.lead"));
}
