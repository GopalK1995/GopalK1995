// Email links (invite, recovery) must never run on top of somebody else's session, nor fall through to it.
import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, isAppCookie, verifySession } from "./session";
import { createSupabaseServerClient } from "../supabase/server";

/** Email of whoever is signed in on this browser, or null. Demo sessions do not count. */
export async function signedInEmail(): Promise<string | null> {
  const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (s && !s.demo) return s.email;
  const sb = await createSupabaseServerClient();
  return sb ? (await sb.auth.getUser()).data.user?.email ?? null : null;
}

/** Sign this browser out by dropping its cookies. Deliberately not supabase.signOut(): that also deletes the PKCE verifier a
 *  pending reset link needs, and by default ends the person's sessions on every device. */
export async function leaveSession() {
  const store = await cookies();
  for (const c of store.getAll()) if (isAppCookie(c.name) || /^sb-.+-auth-token(\.\d+)?$/.test(c.name)) store.delete(c.name);
}
