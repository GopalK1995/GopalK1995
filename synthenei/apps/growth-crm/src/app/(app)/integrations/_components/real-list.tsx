import Link from "next/link";
import { ConnectorChip } from "./connector-chip";
import { ConnectorBrowser, type ConnectorItem } from "./connector-browser";
import { actionOf, statusOf, summarize, chipForStatus } from "../_lib/catalog";
import { relTime } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ConnectorRowView } from "../_lib/types";
import type { T } from "../_lib/strings";

const STALE_MS = 26 * 3600e3;   // freshness ruler: a live source with no sync for 26 h is stale
/** The connector behind the "Instagram and Facebook" entry. */
const META = "meta-ads";
/** Only a connection that exists and is not parked can be "stale"; a never-connected or disconnected row has no sync to judge (UXA-018). */
const SYNCING = new Set(["connected", "sandbox", "needs_attention", "error"]);
/** 44 px touch target on a phone, the compact control from md up. */
const tall = "h-11 md:h-8";

export function Freshness({ at, now, t }: { at: string | null; now: string; t: T }) {
  if (!at) return <span className="text-ink-3">{t("never")}</span>;
  const stale = Date.parse(now) - new Date(at).getTime() > STALE_MS;
  return <span className={stale ? "text-warn-ink" : "text-ink-2"} data-stale={stale ? "true" : "false"}>{t(stale ? "freshness.stale" : "freshness.fresh", { when: relTime(at, now) })}</span>;
}

const showSync = (r: ConnectorRowView) => !!r.connectionId && SYNCING.has(r.chip);

/** Plain-language state of the Instagram and Facebook entry, so the list says what to do next, not just a chip. */
function metaNeed(r: ConnectorRowView): string {
  switch (r.chip) {
    case "connected": case "sandbox": return "meta.listNeed.connected";
    case "needs_attention": case "error": return "meta.listNeed.reconnect";
    case "available": case "disconnected": return "meta.listNeed.connect";
    default: return "meta.listNeed.blocked";
  }
}

/** The obvious front door for Instagram and Facebook: plain description, status and a Connect button (AUD-127 / UXA-016). */
export function MetaFeatured({ r, now, t }: { r: ConnectorRowView; now: string; t: T }) {
  const idle = r.chip === "available" || r.chip === "disconnected";
  return (
    <Card className="mb-4 p-4 sm:p-5" data-testid="meta-featured" data-connector={r.id}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-[16px] font-semibold leading-6 text-ink">{t("meta-ads.name")}</h2>
            <ConnectorChip state={chipForStatus(statusOf(r.chip))} label={t(`status.${statusOf(r.chip)}`)} />
            {r.chip === "sandbox" && <span className="text-12 text-ink-3">{t("sandboxTag")}</span>}
          </div>
          <p className="mt-1 max-w-2xl text-13 text-ink-2">{t("meta-ads.blurb")}</p>
          <p className="mt-1 text-13 font-medium text-ink" data-testid="meta-need">{t(metaNeed(r))}</p>
          {showSync(r) && <p className="mt-0.5 text-12 text-ink-3">{t("colLastSync")}: <Freshness at={r.lastSyncAt} now={now} t={t} /></p>}
        </div>
        <Link href={`/integrations/${r.id}`} className={cn(buttonVariants({ variant: idle || r.chip === "needs_attention" || r.chip === "error" ? "primary" : "quiet" }), tall, "shrink-0 self-stretch sm:self-auto")}>
          {t(idle ? "meta.listButtonConnect" : "meta.listButtonManage")}
        </Link>
      </div>
    </Card>
  );
}

function itemFor(r: ConnectorRowView, now: string, t: T): ConnectorItem {
  const status = statusOf(r.chip), action = actionOf(r);
  const stale = showSync(r) && !!r.lastSyncAt && Date.parse(now) - new Date(r.lastSyncAt).getTime() > STALE_MS;
  const note = r.chip === "sandbox" ? t("sandboxTag") : showSync(r) ? (r.lastSyncAt ? t(stale ? "freshness.stale" : "freshness.fresh", { when: relTime(r.lastSyncAt, now) }) : t("never")) : "";
  return { id: r.id, name: r.name, category: r.category, categoryLabel: categoryLabel(r.category, t), status, statusLabel: t(`status.${status}`), action, actionLabel: t(`action.${action}`), note, stale, hint: action === "request" ? t("action.requestHint") : null };
}
const categoryLabel = (c: string, t: T) => { const k = `category.${c}`; const v = t(k); return v === k ? c : v; };

/** Instagram and Facebook first, then the whole catalogue as one browsable list: summary strip, search, status and category filters, grouped by category. */
export function RealList({ rows, now, t }: { rows: ConnectorRowView[]; now: string; t: T }) {
  const meta = rows.find((r) => r.id === META);
  const rest = rows.filter((r) => r.id !== META);
  const items = rest.map((r) => itemFor(r, now, t));
  const counts = summarize(rows);
  const statusLabels = { connected: t("status.connected"), attention: t("status.attention"), not_connected: t("status.not_connected") };
  const categories = [...new Set(rest.map((r) => r.category))].map((c) => ({ value: c, label: categoryLabel(c, t) })).sort((a, b) => a.label.localeCompare(b.label));
  return (
    <>
      {meta && <MetaFeatured r={meta} now={now} t={t} />}
      <p className="sr-only">{t("browse.summary", { total: counts.total, connected: counts.connected, attention: counts.attention, notConnected: counts.not_connected })}</p>
      <ConnectorBrowser items={items} categories={categories}
        labels={{ search: t("browse.search"), category: t("browse.category"), all: t("browse.all"), clear: t("browse.clear"), none: t("browse.none"), summaryLabel: t("browse.summaryLabel"), requested: t("action.requested"), requestFailed: t("action.requestFailed"), count: t("browse.count", { n: "{n}" }), filterBy: t("browse.filterBy", { status: "{status}" }), counts: { connected: counts.connected, attention: counts.attention, not_connected: counts.not_connected }, statusLabels }} />
    </>
  );
}
