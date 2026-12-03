import { redirect } from "next/navigation";
import { setPassword } from "@/lib/auth/actions";
import { needsStepUp, SET_PASSWORD_STEP_UP } from "@/lib/auth/step-up";
import { safeNext } from "@/lib/auth/cookies";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/components/ui/submit-button";
import { AuthAlert, AuthShell, authField } from "../_shell";
import { getT, pageTitle } from "@/i18n/server";
import { PasswordFields } from "./password-fields";

export const generateMetadata = pageTitle("setPassword");
const ERR_KEYS = ["short", "long", "common", "context", "mismatch", "same", "session", "failed"];

export default async function SetPassword({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;
  const t = await getT("auth");
  const sb = await createSupabaseServerClient();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  if (!user) return <AuthShell back={t("shell.backToSignIn")} title={t("setPassword.expiredTitle")}><AuthAlert>{t("setPassword.expired")}</AuthAlert></AuthShell>;
  if (sb && await needsStepUp(sb)) redirect(SET_PASSWORD_STEP_UP);
  return (
    <AuthShell back={t("shell.backToSignIn")} title={t("setPassword.title")} lead={t("setPassword.lead", { email: user.email ?? t("setPassword.yourAccount") })}>
      {sp.error && <AuthAlert>{t(`setPassword.errors.${ERR_KEYS.includes(sp.error) ? sp.error : "failed"}`)}</AuthAlert>}
      <form action={setPassword} className="space-y-3">
        <input type="hidden" name="next" value={safeNext(sp.next) ?? ""} />
        <PasswordFields fieldClass={authField} labels={{ password: t("setPassword.newPassword"), confirm: t("setPassword.confirm"), hint: t("setPassword.hint"), counter: t("setPassword.counter", { count: "__N__" }), counterOk: t("setPassword.counterOk", { count: "__N__" }) }} />
        <SubmitButton variant="primary" size="lg" className="w-full" pendingLabel={t("setPassword.saving")}>{t("setPassword.save")}</SubmitButton>
      </form>
    </AuthShell>
  );
}
