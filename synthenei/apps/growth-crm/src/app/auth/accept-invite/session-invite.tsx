"use client";
import { useEffect, useState } from "react";
import { acceptInviteSession } from "@/lib/auth/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { AuthAlert } from "../_shell";

/** Invitations sent by the admin API come back from Supabase with the session in the URL fragment, which no server ever sees.
 *  The fragment is read here, removed from the address bar, and only used when the person presses the button. */
export function SessionInvite({ signedIn, labels }: { signedIn: string | null; labels: { accept: string; accepting: string; incomplete: string; expired: string; signedIn: string } }) {
  const [state, setState] = useState<{ access: string; refresh: string } | "incomplete" | "expired" | null>(null);
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1));
    const access = h.get("access_token"), refresh = h.get("refresh_token");
    if (access && refresh && (h.get("type") === "invite" || h.get("type") === "recovery")) {
      setState({ access, refresh });
      window.history.replaceState(null, "", window.location.pathname);
    } else setState((s) => s ?? (h.get("error") ? "expired" : "incomplete"));
  }, []);
  if (state === null) return null;
  if (typeof state === "string") return <AuthAlert>{labels[state]}</AuthAlert>;
  return (
    <form action={acceptInviteSession} className="space-y-3">
      {signedIn && <><AuthAlert tone="info">{labels.signedIn}</AuthAlert><input type="hidden" name="switch" value="1" /></>}
      <input type="hidden" name="access_token" value={state.access} />
      <input type="hidden" name="refresh_token" value={state.refresh} />
      <SubmitButton variant="primary" size="lg" className="w-full" pendingLabel={labels.accepting}>{labels.accept}</SubmitButton>
    </form>
  );
}
