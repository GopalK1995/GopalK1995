import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { completeLogin } from "@/lib/auth/actions";
import { safeNext } from "@/lib/auth/cookies";
import { signedInEmail } from "@/lib/auth/leave";
import { acceptAllQuietly } from "@/lib/auth/invitations";

const LINK_TYPES = ["invite", "recovery", "signup", "email", "magiclink"] as const;

/** PKCE / OTP landing for Supabase emails. Exchanges the code, then continues (set-password for invite and reset links). */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const sb = await createSupabaseServerClient();
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url));
  // Never /login: a signed-in browser is bounced from there to its own Home, which looks like the link worked.
  const fail = () => to("/auth/accept-invite?link=expired");
  if (!sb) return to("/login?error=no_backend");
  const next = safeNext(q.get("next"));
  const code = q.get("code"), hash = q.get("token_hash"), type = LINK_TYPES.find((t) => t === q.get("type"));
  let recovery = next?.startsWith("/auth/set-password") ?? false;
  // Somebody is already signed in here: leave the link unspent and ask first.
  const accountLink = code ? recovery : type === "invite" || type === "recovery";
  if ((code || hash) && accountLink && await signedInEmail()) return to(`/auth/accept-invite?then=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`);
  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error) return fail();
  } else if (hash && type) {
    const { error } = await sb.auth.verifyOtp({ token_hash: hash, type: type === "magiclink" ? "email" : type });
    if (error) return fail();
    if (type === "invite") await acceptAllQuietly(sb); // emailed token matched this address (no-op before 0037)
    recovery = recovery || type === "invite" || type === "recovery";
  } else if (next === "/auth/accept-invite") {
    // Admin invitations use the implicit flow: the tokens are in the URL fragment, which the browser carries across this redirect.
    return to("/auth/accept-invite");
  } else return fail();
  if (recovery) return to("/auth/set-password");
  await completeLogin(next); // redirects
  return to("/");
}
