// GET /api/oauth/[connector]/callback?code&state
// Verifies the signed cookie + state + user + workspace, consumes the one-time state, exchanges the code (PKCE verifier from the
// cookie), puts the tokens in the Vault and flips the connection. The code, tokens and verifier are never logged or put in a URL.
import "@/lib/connectors/all";
import { NextResponse, type NextRequest } from "next/server";
import { requireActive } from "@/lib/auth/server";
import { AuthzError } from "@/lib/authz";
import { assertCan } from "@/lib/authz/load";
import { actorFromPrincipal, audit } from "@/lib/audit/record";
import { completeOAuth } from "@/lib/connectors/core/lifecycle";
import { connectGoogleUser } from "@/lib/connectors/google/calendar/grants";
import { OPT_IN_KEY } from "@/lib/connectors/google/gmail/constants";
import { gmailGate } from "@/lib/connectors/google/gmail/gate";
import { gmailMailboxOf, recordGmailMailboxes } from "@/lib/connectors/google/gmail/mailbox";
import { cookieName, exchangeCode, resolveRedirectUri, safeReturnPath } from "@/lib/connectors/core/oauth";
import { checkCallback } from "@/lib/connectors/core/oauth-flow";
import { CredentialError, TransientError } from "@/lib/connectors/core/types";
import { consoleLogger, runtimeFromDb, vendorEnv } from "@/lib/connectors/core/runtime";
import { getConnector, isUsableIn } from "@/lib/connectors/registry";
import { dbForRequest } from "@/lib/db/client";
import { serviceAs } from "@/lib/db/service-access";
import { from } from "@/lib/db/query";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function done(req: NextRequest, connector: string, query: string, returnTo?: string) {
  const path = safeReturnPath(returnTo, `/integrations/${encodeURIComponent(connector)}`);
  const res = NextResponse.redirect(new URL(`${path}?${query}`, req.url), { status: 303, headers: { "cache-control": "no-store" } });
  res.cookies.set(cookieName(connector), "", { httpOnly: true, path: "/api/oauth", maxAge: 0 });   // the cookie is single use either way
  return res;
}
const fail = (req: NextRequest, connector: string, code: string) => done(req, connector, `error=${code}`);

export async function GET(req: NextRequest, ctx: { params: Promise<{ connector: string }> }) {
  const { connector } = await ctx.params;
  if (env.demoMode || !env.supabaseConfigured) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { session, active } = await requireActive();
  if (session.demo) return NextResponse.json({ error: "not found" }, { status: 404 });
  let principal;
  try { principal = await assertCan("integrations.manage"); } catch (e) { if (e instanceof AuthzError) return fail(req, connector, "denied"); throw e; }

  const def = getConnector(connector);
  const secret = env.sessionSecret;
  if (!def?.oauth || def.auth !== "oauth2" || !isUsableIn(def, env.appEnv) || !secret) return fail(req, connector, "unknown_connector");

  const sp = req.nextUrl.searchParams;
  const svc = serviceAs({ uid: session.uid, workspaceId: active.ws.uuid }, "oauth-callback");
  const check = await checkCallback({
    connector, query: { code: sp.get("code"), state: sp.get("state"), error: sp.get("error") }, cookieToken: req.cookies.get(cookieName(connector))?.value, secret,
    uid: session.uid, activeWs: active.ws.uuid,
    // One statement: DELETE ... RETURNING. Select-then-delete let two parallel callbacks both see the row and both pass (INTG-017).
    // Exactly one caller gets a row back; an expired state matches nothing and is also not consumable.
    consumeState: async (hash) => {
      const del = await (from(svc, "oauth_states") as unknown as { delete(): { eq(c: string, v: string): { gt(c: string, v: string): { select(c: string): PromiseLike<{ data: unknown[] | null; error: unknown }> } } } })
        .delete().eq("state_hash", hash).gt("expires_at", new Date().toISOString()).select("state_hash");
      return !del.error && ((del.data as unknown[] | null) ?? []).length > 0;
    },
  });
  if (!check.ok) consoleLogger("oauth-callback").warn("oauth_precheck_failed", { connector, reason: check.reason });
  if (!check.ok) return fail(req, connector, check.reason === "denied" ? "oauth_denied" : check.reason === "expired" ? "oauth_expired" : check.reason === "state_mismatch" || check.reason === "state_replayed" ? "oauth_state" : "oauth_failed");

  const vEnv = vendorEnv();
  const redirectUri = resolveRedirectUri({ OAUTH_REDIRECT_URIS: vEnv.OAUTH_REDIRECT_URIS, APP_BASE_URL: env.appBaseUrl }, connector);
  if (!redirectUri) return fail(req, connector, "redirect_not_allowed");
  try {
    const tokens = await exchangeCode(def.oauth, { code: check.code, redirectUri, clientId: vEnv[def.oauth.clientIdEnv] ?? "", clientSecret: vEnv[def.oauth.clientSecretEnv] ?? "", verifier: check.cookie.verifier });
    const tenant = await from(await dbForRequest(), "workspaces").select("tenant_id").eq("id", active.ws.uuid).maybeSingle();
    const tenantId = (tenant.data as { tenant_id?: string } | null)?.tenant_id;
    if (!tenantId) return fail(req, connector, "oauth_failed");
    const rt = { ...runtimeFromDb(svc), audit: async (e: { action: string; summary: string; connectionId: string; detail?: Record<string, unknown> }) => { await audit(actorFromPrincipal(principal), { action: e.action, summary: e.summary, object: { table: "integrations", id: e.connectionId }, detail: e.detail }); } };
    const actor = { uid: session.uid, tenantId, workspaceId: active.ws.uuid };
    // Per-user Google grants: calendar and Gmail keep each user's own grant beside the first. Gmail is stamped as opted in only while its gate is open.
    if (connector === "gmail" && !gmailGate(vEnv, true).open) return fail(req, connector, "gate_closed");
    // Gmail: the mailbox address (from Google, with this grant) is kept so push notifications can be routed to this connection.
    const mailbox = connector === "gmail" ? await gmailMailboxOf(tokens.secrets, vEnv) : undefined;
    const r = connector === "google-calendar" || connector === "gmail"
      ? await connectGoogleUser(rt, actor, connector, tokens, connector === "gmail" ? { email: mailbox, flags: { [OPT_IN_KEY]: new Date().toISOString() } } : {})
      : await completeOAuth(rt, actor, connector, tokens);
    if (!r.ok) return fail(req, connector, r.code);
    // A failure here does not undo the connection: the 15-minute poll still works, only instant push for this mailbox is missing.
    if (connector === "gmail") await recordGmailMailboxes(svc, rt.vault, r.value).catch(() => consoleLogger("oauth-callback").warn("gmail_mailbox_not_recorded", { connection: r.value.id }));
    return done(req, connector, "connected=1", check.cookie.returnTo);
  } catch (e) {
    consoleLogger("oauth-callback").warn("oauth_exchange_failed", { connector, kind: e instanceof Error ? e.constructor.name : typeof e, message: String(e instanceof Error ? e.message : e).slice(0, 200) });
    return fail(req, connector, e instanceof CredentialError ? "oauth_denied" : e instanceof TransientError ? "oauth_failed" : "oauth_failed");
  }
}
