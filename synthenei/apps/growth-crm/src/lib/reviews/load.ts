// Loads the Reviews page for the active workspace through the request client (RLS: inbox.read). Demo sessions show the empty state:
// no sample reviews are made up. Server only.
import "server-only";
import "@/lib/connectors/all";
import { requireActive } from "@/lib/auth/server";
import { can } from "@/lib/authz";
import { loadPrincipal } from "@/lib/authz/load";
import { vendorEnv } from "@/lib/connectors/core/runtime";
import { supabaseStore } from "@/lib/connectors/core/store-supabase";
import { RESOURCE_ID } from "@/lib/connectors/google/business-profile/constants";
import { envConfigured, getConnector } from "@/lib/connectors/registry";
import { dbForRequest, type Db } from "@/lib/db/client";
import { from, type Qb } from "@/lib/db/query";
import { env } from "@/lib/env";
import { mergeReviews, toItem, type ReviewItem } from "./model";

type R = Record<string, unknown>;
const PAGE = 1000, MAX_PAGES = 10;

export interface GoogleState {
  /** off: not switched on for this environment; unconnected; pick: connected, no listing chosen; ready: listing chosen; hidden: the role cannot see integrations. */
  state: "off" | "unconnected" | "pick" | "ready" | "attention" | "hidden";
  connectionId: string | null; listing: string | null; lastSyncAt: string | null; switchedOn: boolean; oauthConfigured: boolean;
}
export type ReviewsView =
  | { state: "denied" }
  | { state: "error" }
  | { state: "ok"; items: ReviewItem[]; truncated: boolean; canImport: boolean; canManage: boolean; google: GoogleState };

const NO_GOOGLE: GoogleState = { state: "hidden", connectionId: null, listing: null, lastSyncAt: null, switchedOn: false, oauthConfigured: false };

async function loadGoogle(db: Db, ws: string): Promise<GoogleState> {
  const r = await from(db, "integrations").select("id, status, external_account_id, external_account_label, last_sync_at").eq("workspace_id", ws).eq("connector_id", "google-business").limit(5);
  if (r.error) throw new Error("integration read failed");
  const conn = ((r.data as R[] | null) ?? []).find((c) => c.status !== "disconnected" && c.status !== "not_configured") ?? null;
  const av = await supabaseStore(db, env.appEnv).getAvailability("google-business");
  const switchedOn = !!av && av.mode !== "disabled";
  const def = getConnector("google-business");
  const listed = !!conn && RESOURCE_ID.test(String(conn.external_account_id ?? ""));
  return {
    state: !switchedOn ? "off" : !conn ? "unconnected" : conn.status === "needs_attention" || conn.status === "error" ? "attention" : listed ? "ready" : "pick",
    connectionId: conn ? String(conn.id) : null, listing: listed ? String(conn!.external_account_label ?? conn!.external_account_id) : null,
    lastSyncAt: typeof conn?.last_sync_at === "string" ? conn.last_sync_at : null, switchedOn, oauthConfigured: !!def && envConfigured(def, vendorEnv()),
  };
}

export async function loadReviews(): Promise<ReviewsView> {
  const { session, active } = await requireActive();
  const principal = await loadPrincipal();
  if (!can(principal, "inbox.read")) return { state: "denied" };
  const canManage = can(principal, "integrations.manage") && !active.support;
  const canImport = canManage && can(principal, "inbox.reply");
  if (session.demo) return { state: "ok", items: [], truncated: false, canImport, canManage, google: { ...NO_GOOGLE, state: "off" } };
  try {
    const db = await dbForRequest(), ws = active.ws.uuid, rows: R[] = [];
    let truncated = false;
    for (let n = 0; ; n++) {
      if (n === MAX_PAGES) { truncated = true; break; }
      const q = from(db, "reviews").select("id, integration_id, external_id, rating, review_text, author_name, reviewed_at, reply_status, reply_draft, external_reply").eq("workspace_id", ws).order("id") as Qb & { range(a: number, b: number): Qb };
      const r = await q.range(n * PAGE, (n + 1) * PAGE - 1);
      if (r.error) throw new Error("review read failed");
      const got = (r.data as R[] | null) ?? [];
      rows.push(...got);
      if (got.length < PAGE) break;
    }
    let google = NO_GOOGLE;
    if (can(principal, "integrations.read")) { try { google = await loadGoogle(db, ws); } catch (e) { console.error("[reviews] google status", e instanceof Error ? e.message : "failed"); } }
    return { state: "ok", items: mergeReviews(rows.map(toItem)), truncated, canImport, canManage, google };
  } catch (e) {
    console.error("[reviews]", e instanceof Error ? e.message : "failed");
    return { state: "error" };
  }
}
