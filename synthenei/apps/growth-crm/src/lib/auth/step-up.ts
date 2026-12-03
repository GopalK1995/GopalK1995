// Supabase refuses a password change on a one-factor session once the account has a verified authenticator,
// so a reset or invite link must ask for the 6-digit code before the new password can be saved.
export interface StepUpClient {
  auth: { mfa: { getAuthenticatorAssuranceLevel(): PromiseLike<{ data: { currentLevel?: string | null; nextLevel?: string | null } | null }> } };
}

export const SET_PASSWORD_STEP_UP = `/auth/mfa?next=${encodeURIComponent("/auth/set-password")}`;

export async function needsStepUp(sb: StepUpClient): Promise<boolean> {
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.nextLevel === "aal2" && data.currentLevel !== "aal2";
}
