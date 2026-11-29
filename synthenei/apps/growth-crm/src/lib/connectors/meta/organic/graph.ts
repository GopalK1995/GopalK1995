// Graph API gateway for organic posts and insights. Same transport rules as the Meta ads connector: retries 429/5xx and Meta's
// rate-limit codes (HTTP 400 with code 4/17/32/613/80001...) with exponential backoff, honours Retry-After, keeps the vendor code,
// never logs bodies or tokens, signs calls with appsecret_proof when the app secret is known.
import { backoffMs, parseRetryAfter } from "../../core/http";
import { CredentialError, DEFAULT_RATE_POLICY, TransientError, type RateLimitPolicy } from "../../core/types";
import { appSecretProof } from "../../meta-ads/graph";
import { errorFromResponse, MetaApiError } from "../../meta-ads/gateway";
import {
  mapAccountInsights, mapFbPost, mapFbPostFields, mapFbPostInsights, mapIgMedia, mapIgPostInsights, count,
} from "./mappers";
import type { AccountDay, OrganicGateway, Page, PostKind, PostMetrics, RemotePost, RemoteProfile, SocialPlatform } from "./types";

export interface OrganicGraphOpts {
  apiBase: string; version: string; pageToken?: string; pageId?: string; igUserId?: string; appSecret?: string;
  fetch?: typeof fetch; sleep?: (ms: number) => Promise<void>; random?: () => number; policy?: Partial<RateLimitPolicy>;
  /** Clock for clamping a report window to "now" (tests). */ now?: () => number;
}
type R = Record<string, unknown>;
const isObj = (v: unknown): v is R => !!v && typeof v === "object" && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const afterOf = (j: R): string | undefined => (isObj(j.paging) && typeof j.paging.next === "string" && isObj(j.paging.cursors) && typeof j.paging.cursors.after === "string" ? j.paging.cursors.after.slice(0, 500) : undefined);
const nextDay = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) + 86400e3).toISOString().slice(0, 10);
/** The instant an IST calendar day starts (00:00 +05:30), in unix seconds. Day windows are IST days, the same days the rest of the app labels rows with. */
const istStartSec = (day: string): number => Math.floor(Date.parse(`${day}T00:00:00+05:30`) / 1000);

/**
 * Highest usage percentage Meta reports in its rate headers (AUD-131, INTG-032): `x-app-usage` / `x-page-usage` (call_count, total_time,
 * total_cputime) and `x-business-use-case-usage` (the same, keyed by id, plus estimated_time_to_regain_access in minutes). A block that is
 * already in force counts as 100. Null = no header or nothing readable. Never throws.
 */
export function usagePct(h: { get(name: string): string | null }): number | null {
  let best: number | null = null;
  const take = (o: unknown): void => {
    if (!isObj(o)) return;
    for (const k of ["call_count", "total_time", "total_cputime"]) { const n = Number(o[k]); if (Number.isFinite(n)) best = Math.max(best ?? 0, n); }
    const regain = Number(o.estimated_time_to_regain_access);
    if (Number.isFinite(regain) && regain > 0) best = 100;
  };
  for (const name of ["x-app-usage", "x-page-usage", "x-business-use-case-usage"]) {
    const raw = h.get(name);
    if (!raw) continue;
    let j: unknown; try { j = JSON.parse(raw); } catch { continue; }
    if (isObj(j) && ("call_count" in j || "total_time" in j || "total_cputime" in j)) take(j);
    else if (isObj(j)) for (const v of Object.values(j)) { if (Array.isArray(v)) v.forEach(take); else take(v); }
  }
  return best;
}

const IG_MEDIA_FIELDS = "id,caption,media_type,media_product_type,permalink,media_url,thumbnail_url,timestamp";
const FB_POST_FIELDS = "id,message,permalink_url,created_time,full_picture,attachments{media_type},reactions.summary(true).limit(0),comments.summary(true).limit(0),shares";
export const PAGE_SIZE = 50;

/** Instagram media insights metric list by kind. Asking for a metric a type does not support fails the whole call, so it is per kind. */
export function igMetricsFor(kind: PostKind): string {
  switch (kind) {
    case "story": return "reach,views,shares";
    case "reel": return "reach,views,likes,comments,shares,saved";
    case "video": return "reach,views,likes,comments,shares,saved";
    default: return "reach,views,likes,comments,shares,saved";
  }
}

export function makeOrganicGraph(o: OrganicGraphOpts): OrganicGateway {
  const p = { ...DEFAULT_RATE_POLICY, ...o.policy };
  const doFetch = o.fetch ?? fetch;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const base = `${o.apiBase.replace(/\/+$/, "")}/${o.version}`;
  const nowSec = (): number => Math.floor((o.now ?? Date.now)() / 1000);
  let usage = 0;   // highest usage % seen on any response of this gateway (reset by nothing: a gateway lives for one run)
  const token = (): string => { if (!o.pageToken) throw new CredentialError("Meta page token is missing"); return o.pageToken; };
  const ig = (): string => { if (!o.igUserId) throw new CredentialError("No Instagram account is connected"); return o.igUserId; };
  const page = (): string => { if (!o.pageId) throw new CredentialError("No Facebook Page is connected"); return o.pageId; };

  async function get<T = R>(path: string, query: Record<string, string | undefined>): Promise<T> {
    const t = token();
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined) q.set(k, v);
    if (o.appSecret) q.set("appsecret_proof", appSecretProof(t, o.appSecret));
    const url = `${base}/${path.replace(/^\/+/, "")}?${q.toString()}`;
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try { res = await doFetch(url, { method: "GET", headers: { accept: "application/json", authorization: `Bearer ${t}` } }); }
      catch {
        if (attempt >= p.maxRetries) throw new TransientError("Meta API unreachable");
        await sleep(backoffMs(attempt, p, o.random));
        continue;
      }
      const u = res.headers ? usagePct(res.headers) : null; if (u !== null) usage = u;
      if (res.ok) return (await res.json()) as T;
      let body: unknown = null;
      try { body = await res.json(); } catch { /* no body */ }
      const err = errorFromResponse(res.status, body);
      if (err instanceof MetaApiError && err.transient) {
        const ra = parseRetryAfter(res.headers.get("retry-after"));
        if (attempt >= p.maxRetries) throw new TransientError(`Meta API kept failing (code ${err.code || res.status})`, ra);
        await sleep(Math.min(p.maxDelayMs, ra ?? backoffMs(attempt, p, o.random)));
        continue;
      }
      throw err;
    }
  }
  /**
   * Insights Meta refuses for ONE post because of the post itself (removed, or created before the account became a business account:
   * subcode 2108006) are "no data", not a failed sync. Codes 100 (bad field/metric/parameter) and 10 (permission) used to be swallowed
   * here too, which hid a wrong metric name for every post behind "ok" (INTG-008): they now propagate so the run records the code.
   */
  const noData = (e: unknown): boolean => e instanceof MetaApiError && (e.failure === "not_found" || e.subcode === 2108006);

  return {
    kind: "graph",
    usagePct: () => usage,
    async profile(plat): Promise<RemoteProfile> {
      if (plat === "instagram") {
        const j = await get(ig(), { fields: "id,username,name,followers_count" });
        const username = typeof j.username === "string" ? j.username.slice(0, 120) : null;
        return { externalId: ig(), displayName: typeof j.name === "string" && j.name ? j.name.slice(0, 120) : username, username, followers: count(j.followers_count) };
      }
      const j = await get(page(), { fields: "id,name,followers_count,fan_count" });
      return { externalId: page(), displayName: typeof j.name === "string" ? j.name.slice(0, 120) : null, username: null, followers: count(j.followers_count) ?? count(j.fan_count) };
    },
    async posts(plat, i): Promise<Page<RemotePost>> {
      if (plat === "instagram") {
        // No `since` here: the /media edge is cursor-paged newest first and the time filter is not reliable on it, so a `since` could hide
        // posts. The sync stops paging itself once a page is entirely older than its cut-off.
        const j = await get(`${ig()}/media`, { fields: IG_MEDIA_FIELDS, limit: String(PAGE_SIZE), after: i.after });
        return { items: arr(j.data).map((x) => mapIgMedia(x)).filter((x): x is RemotePost => !!x), after: afterOf(j) };
      }
      const j = await get(`${page()}/published_posts`, { fields: FB_POST_FIELDS, limit: String(PAGE_SIZE), after: i.after, since: i.since ? String(Math.floor(Date.parse(i.since) / 1000)) : undefined });
      return { items: arr(j.data).map(mapFbPost).filter((x): x is RemotePost => !!x), after: afterOf(j) };
    },
    async stories(plat): Promise<RemotePost[]> {
      if (plat !== "instagram") return [];
      const j = await get(`${ig()}/stories`, { fields: IG_MEDIA_FIELDS });
      return arr(j.data).map((x) => mapIgMedia(x, true)).filter((x): x is RemotePost => !!x);
    },
    async postMetrics(plat, post): Promise<PostMetrics | null> {
      try {
        if (plat === "instagram") return mapIgPostInsights(await get(`${post.externalId}/insights`, { metric: igMetricsFor(post.kind) }), post.kind);
        const inline = post.inline ?? mapFbPostFields(await get(post.externalId, { fields: "reactions.summary(true).limit(0),comments.summary(true).limit(0),shares" }));
        return mapFbPostInsights(await get(`${post.externalId}/insights`, { metric: "post_impressions,post_impressions_unique,post_clicks" }), inline);
      } catch (e) { if (noData(e)) return null; throw e; }
    },
    async accountDays(plat, i, report): Promise<AccountDay[]> {
      // Each metric group is its own call: one unsupported metric makes Graph fail the WHOLE request with code 100, which used to blank
      // every account metric (INTG-009). A failed group is reported with its Graph code and the others still land.
      const out: unknown[] = [];
      let firstError: unknown = null, ok = 0;
      const attempt = async (label: string, run: () => Promise<R[]>): Promise<void> => {
        try { out.push(...(await run())); ok++; }
        catch (e) {
          if (e instanceof CredentialError || e instanceof TransientError) throw e;
          firstError ??= e;
          report?.(label, e instanceof MetaApiError ? e.code : 0);
        }
      };
      // IST day windows: [00:00 IST of `since`, 00:00 IST after `until`), clamped to now (a window end in the future is not asked for).
      const range = { since: String(istStartSec(i.since)), until: String(Math.min(istStartSec(nextDay(i.until)), nowSec())) };
      if (plat === "instagram") {
        // time_series metrics (period=day): reach, follower_count (Meta only keeps the last 30 days of follower_count).
        await attempt("reach", async () => arr((await get(`${ig()}/insights`, { metric: "reach", period: "day", ...range })).data) as R[]);
        await attempt("follower_count", async () => arr((await get(`${ig()}/insights`, { metric: "follower_count", period: "day", ...range })).data) as R[]);
        // total_value-only metrics: one total per call, so one call per IST day (capped), stamped with that day explicitly (the response
        // carries no per-day bucket), so a restated day replaces the same (account, day) row and is never added to another.
        const days: string[] = [];
        for (let d = i.since; d <= i.until && days.length < 8; d = nextDay(d)) days.push(d);
        for (const metric of ["profile_views", "website_clicks"]) {
          await attempt(metric, async () => {
            const rows: R[] = [];
            for (const d of days) {
              const end = Math.min(istStartSec(nextDay(d)), nowSec());
              if (end <= istStartSec(d)) continue;   // a day that has not started
              const j = await get(`${ig()}/insights`, { metric, metric_type: "total_value", period: "day", since: String(istStartSec(d)), until: String(end) });
              for (const e of arr(j.data)) if (isObj(e) && isObj(e.total_value)) rows.push({ name: e.name, values: [{ value: e.total_value.value, day: d }] });
            }
            return rows;
          });
        }
      } else {
        // Reach has two names: Meta retired page_impressions_unique for newer app versions (UNVERIFIED which versions); the media-view
        // variant is tried when the first is refused, so one rename does not blank the trend.
        const reach = ["page_impressions_unique", "page_total_media_view_unique"];
        let reachOk = false, reachErr: unknown = null;
        for (const metric of reach) {
          if (reachOk) break;
          try { out.push(...(arr((await get(`${page()}/insights`, { metric, period: "day", ...range })).data) as R[])); reachOk = true; ok++; }
          catch (e) { if (e instanceof CredentialError || e instanceof TransientError) throw e; reachErr ??= e; }
        }
        if (!reachOk) { firstError ??= reachErr; report?.("reach", reachErr instanceof MetaApiError ? reachErr.code : 0); }
        for (const metric of ["page_daily_follows_unique", "page_follows"]) {
          await attempt(metric, async () => arr((await get(`${page()}/insights`, { metric, period: "day", ...range })).data) as R[]);
        }
      }
      if (ok === 0 && firstError) throw firstError;   // nothing worked: a failure, never an empty "ok"
      return mapAccountInsights(out);
    },
  };
}

export type { SocialPlatform };
