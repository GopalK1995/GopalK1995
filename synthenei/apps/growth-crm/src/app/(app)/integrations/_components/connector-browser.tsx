"use client";
// AUD-127: search, status filter, category filter, summary strip and category groups for the connector list. Strings arrive resolved from the server.
import Link from "next/link";
import { useState, useTransition } from "react";
import { Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { ConnectorChip } from "./connector-chip";
import { chipForStatus, filterRows, groupByCategory, initials, STATUS_ORDER, type DisplayStatus, type RowAction } from "../_lib/catalog";
import { requestConnectorAccess } from "./actions";

export interface ConnectorItem {
  id: string; name: string; category: string; categoryLabel: string; status: DisplayStatus; statusLabel: string; action: RowAction; actionLabel: string;
  /** Last sync or the sandbox tag. Empty for a connector with no connection, so a never-connected row can never read "Stale". */
  note: string; stale: boolean;
  /** Plain reason shown under a "Request access" row. */
  hint: string | null;
}
export interface BrowserLabels {
  search: string; category: string; all: string; clear: string; none: string; summaryLabel: string; requested: string; requestFailed: string;
  count: string; filterBy: string; counts: Record<DisplayStatus, number>; statusLabels: Record<DisplayStatus, string>;
}
const tall = "h-11 md:h-8";

function RequestButton({ item, labels }: { item: ConnectorItem; labels: BrowserLabels }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  if (done) return <span role="status" className={cn(buttonVariants({ variant: "quiet" }), tall, "pointer-events-none shrink-0 opacity-70")}>{labels.requested}</span>;
  return (
    <Button variant="quiet" className={cn(tall, "shrink-0")} loading={pending} aria-label={`${item.actionLabel} ${item.name}`}
      onClick={() => start(async () => { const r = await requestConnectorAccess(item.id); if (r.ok) { setDone(true); toast(r.message); } else toast(labels.requestFailed, r.message); })}>
      {item.actionLabel}
    </Button>
  );
}

function Row({ item, labels }: { item: ConnectorItem; labels: BrowserLabels }) {
  return (
    <li data-connector={item.id} data-status={item.status} data-action={item.action} className="flex items-center gap-3 rounded-control border border-line bg-surface p-3">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-control border border-line bg-paper-2 text-[12px] font-semibold text-ink-2">{initials(item.name)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-13 font-medium text-ink">{item.name}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <ConnectorChip state={chipForStatus(item.status)} label={item.statusLabel} />
          {item.note && <span className={cn("text-12", item.stale ? "text-warn-ink" : "text-ink-3")} data-stale={item.stale ? "true" : "false"}>{item.note}</span>}
        </div>
        {item.hint && <p className="mt-1 text-12 text-ink-3">{item.hint}</p>}
      </div>
      {item.action === "request"
        ? <RequestButton item={item} labels={labels} />
        : <Link href={`/integrations/${item.id}`} aria-label={`${item.actionLabel} ${item.name}`} className={cn(buttonVariants({ variant: item.action === "manage" ? "quiet" : "primary" }), tall, "shrink-0")}>{item.actionLabel}</Link>}
    </li>
  );
}

export function ConnectorBrowser({ items, labels, categories }: { items: ConnectorItem[]; labels: BrowserLabels; categories: { value: string; label: string }[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<DisplayStatus | "">("");
  const [category, setCategory] = useState("");
  const shown = filterRows(items, { q, status, category });
  const groups = groupByCategory(shown);
  const active = !!(q || status || category);
  return (
    <section aria-label={labels.summaryLabel}>
      <ul className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3" data-testid="summary-strip">
        {STATUS_ORDER.map((s) => (
          <li key={s}>
            <button type="button" aria-pressed={status === s} aria-label={labels.filterBy.replace("{status}", labels.statusLabels[s])} onClick={() => setStatus(status === s ? "" : s)}
              className={cn("focus-ring flex min-h-11 w-full items-center justify-between rounded-control border px-3 text-start text-13", status === s ? "border-accent bg-paper-2" : "border-line bg-surface hover:bg-paper-2")}>
              <span className="text-ink-2">{labels.statusLabels[s]}</span><span className="num font-semibold text-ink">{labels.counts[s]}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} aria-label={labels.search}
            className="h-11 w-full rounded-sm border border-field-line bg-surface ps-8 pe-2 text-[13px] placeholder:text-ink-3 focus-ring focus:border-ring md:h-8" />
        </div>
        <label>
          <span className="sr-only">{labels.category}</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 rounded-sm border border-field-line bg-surface ps-2.5 pe-7 text-[13px] text-ink-2 focus-ring focus:border-ring md:h-8 md:text-[12px]">
            <option value="">{labels.category}: {labels.all}</option>
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
        {active && <button type="button" onClick={() => { setQ(""); setStatus(""); setCategory(""); }} className="focus-ring h-11 rounded-sm px-2 text-[12px] text-ink-3 hover:bg-paper-2 hover:text-ink md:h-8">{labels.clear}</button>}
        <p role="status" className="ms-auto text-12 text-ink-3">{labels.count.replace("{n}", String(shown.length))}</p>
      </div>
      {groups.length === 0 ? <p className="rounded-control border border-line bg-surface p-4 text-13 text-ink-2">{labels.none}</p> : (
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <section key={g.category} aria-labelledby={`grp-${g.category}`} data-group={g.category}>
              <h2 id={`grp-${g.category}`} className="mb-2 text-13 font-semibold text-ink">{g.rows[0]!.categoryLabel} <span className="num font-normal text-ink-3">{g.rows.length}</span></h2>
              <ul className="grid gap-2 lg:grid-cols-2">{g.rows.map((r) => <Row key={r.id} item={r} labels={labels} />)}</ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
