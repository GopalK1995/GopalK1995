// Refresh the Supabase session in middleware. Server Components cannot write cookies, so without this every render after
// the one-hour token expiry refreshed on its own and threw the new token away (21 refresh calls in two seconds,
// 3 Dec 2026 17:37Z), leaving the browser with a used refresh token that Supabase eventually rejects.
// getSession() only calls the auth server when the token is expired or about to be.
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest } from "next/server";

export interface RefreshedCookie { name: string; value: string; options: CookieOptions }

/** Updates req.cookies (so this render sees the new token) and returns what the response must set. Never throws. */
export async function refreshSupabaseCookies(req: NextRequest): Promise<RefreshedCookie[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !req.cookies.getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name))) return [];
  const out: RefreshedCookie[] = [];
  try {
    const sb = createServerClient(url, key, {
      cookies: { getAll: () => req.cookies.getAll(), setAll: (list) => list.forEach((c) => { req.cookies.set(c.name, c.value); out.push(c); }) },
    });
    await sb.auth.getSession();
  } catch (e) { console.error("[auth] middleware token refresh failed", e instanceof Error ? e.message : "error"); }
  return out;
}
