"use client";
// <Chart>: the ONE wrapper every chart surface sits in (AUD-189, VIZ-029; spec in docs/audit/reports/VIZ/CHART-COMPONENT-SPEC.md).
//
// It owns everything around the drawing, never the drawing itself (Recharts stays behind the existing chart components, see
// LIBRARY-DECISION.md). Children are the plot: <LineTrend/>, <HBar/>, <Donut/> ...
//
//   <Chart title="Leads per week" question="Is the pipeline filling up?" columns={cols} rows={rows} period="Last 12 weeks" n={rows.length}
//          legend={[{ label: "Paid", color: SERIES[0], marker: "circle" }, ...]} source="CRM leads" asOf="2 Dec, 10:30 IST">
//     <LineTrend ... />
//   </Chart>
//
// What it gives you, for free:
//   frame         titled group (role=group + aria-labelledby, not a landmark), optional one-sentence question, footer with period / source / as-of / small-sample note.
//   a11y          a text summary GENERATED from rows (latest, range, missing count), wired with aria-describedby; one DOM copy at every width.
//   table view    Chart / Table toggle fed from the same rows (a real <table>); only one view is in the DOM at a time.
//   states        loading (skeleton, aria-busy), error (names the source, optional retry), empty (names the missing input). Empty is
//                 automatic when there are no rows or every value is missing (or all zero with emptyWhenAllZero).
//   nulls         null / undefined / NaN is "No data" in the table and summary, never 0. Pass nulls through to the plot as gaps.
//   legend        pass `legend`; give each item a `marker` shape so series differ without colour (WCAG 1.4.1, see marker.tsx).
//   tooltips      build them with <TooltipBox> from kit.tsx and format values with `cell()` so a missing value reads "No data".
// Colours: only var(--chart-*) tokens (SERIES / OTHER in kit.tsx). No raw colours (src/styles/__tests__/no-raw-colours.test.ts).
import { useId, type ReactNode } from "react";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Skeleton } from "@/components/ui/skeleton";
import { SmallSample } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useFormatLocale } from "@/lib/use-formatters";
import type { FormatLocale } from "@/lib/format";
import { Legend } from "./kit";
import type { MarkerShape } from "./marker";
import { ChartWithTable, cell, DEFAULT_CHART_TABLE_LABELS, type ChartTableLabels, type TableColumn, type TableRow } from "./chart-table";

export type ChartState = "ready" | "loading" | "error";
const isMissing = (v: unknown) => v === null || v === undefined || (typeof v === "number" && !Number.isFinite(v));

/** True when there is nothing to plot: no rows, or every numeric cell (columns after the first) is missing. */
export function chartIsEmpty(columns: TableColumn[], rows: TableRow[], opts: { allZero?: boolean } = {}): boolean {
  if (rows.length === 0) return true;
  const vals = rows.flatMap((r) => columns.slice(1).map((c) => r[c.key])).filter((v) => typeof v === "number" || isMissing(v));
  if (vals.every(isMissing)) return true;
  return !!opts.allZero && vals.filter((v) => !isMissing(v)).every((v) => v === 0);
}

/**
 * Plain-language summary generated from the data (never a hand-written interpolated string). One sentence per numeric column:
 * latest value, low and high, and how many rows have no data.
 */
export function summarizeChart(title: string, columns: TableColumn[], rows: TableRow[], noData = DEFAULT_CHART_TABLE_LABELS.noData, locale: FormatLocale = "en"): string {
  const head = `${title}. ${rows.length} ${rows.length === 1 ? "row" : "rows"}.`;
  const parts = columns.slice(1).map((c) => {
    const nums = rows.map((r) => r[c.key]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const missing = rows.filter((r) => isMissing(r[c.key])).length;
    if (nums.length === 0) return `${c.header}: ${noData}.`;
    const last = [...rows].reverse().map((r) => r[c.key]).find((v) => typeof v === "number" && Number.isFinite(v)) as number;
    const f = (v: number) => cell(v, c.format, noData, locale);
    const miss = missing ? `, ${missing} ${noData.toLowerCase()}` : "";
    return `${c.header}: latest ${f(last)}, low ${f(Math.min(...nums))}, high ${f(Math.max(...nums))}${miss}.`;
  });
  return [head, ...parts].join(" ");
}

export interface ChartProps {
  /** Visible heading and the accessible name of the section. */
  title: string;
  /** One sentence: the question this chart answers. */
  question?: ReactNode;
  /** The plot (a Recharts-backed chart component). Not rendered while loading, errored or empty. */
  children: ReactNode;
  /** Table view and summary source. First column is the row label; the rest are the measures. Omit both for a chart with no table. */
  columns?: TableColumn[];
  rows?: TableRow[];
  /** Overrides the generated summary. Use only when the data has no table form. */
  summary?: string;
  state?: ChartState;
  /** Empty-state copy: name the missing input ("No leads in this period"). */
  empty?: { title: string; body?: ReactNode; action?: ReactNode };
  /** Force the empty state even when rows exist (for plots fed by something other than rows). */
  isEmpty?: boolean;
  /** Treat "every value is 0" as empty too (spec: all zero with no history). Default false: a real zero is data. */
  emptyWhenAllZero?: boolean;
  /** Error-state copy. `source` names what failed; `retry` is a button. */
  error?: { source: string; message: string; retry?: ReactNode };
  legend?: { label: string; color: string; shape?: "dot" | "line" | "dash"; marker?: MarkerShape }[];
  /** e.g. "Last 12 weeks" */
  period?: string;
  source?: string;
  /** Already formatted, in IST, e.g. "2 Dec, 10:30 IST". */
  asOf?: string;
  /** Sample size behind the chart. Below lowN a "Small sample" note is shown. */
  n?: number;
  lowN?: number;
  /** Plot height reserved while loading, to avoid layout shift. */
  height?: number;
  labels?: ChartTableLabels;
  defaultView?: "chart" | "table";
  /** Heading element for the title. Default h3. */
  headingAs?: "h2" | "h3" | "h4";
  /** Visually hide the title (kept for screen readers) when the surrounding card already shows one. */
  hideTitle?: boolean;
  className?: string;
}

export function Chart({
  title, question, children, columns, rows, summary, state = "ready", empty, isEmpty, emptyWhenAllZero = false, error, legend, period, source, asOf,
  n, lowN = 20, height = 220, labels = DEFAULT_CHART_TABLE_LABELS, defaultView = "chart", headingAs: H = "h3", hideTitle = false, className,
}: ChartProps) {
  const id = useId();
  const locale = useFormatLocale();
  const table = columns && rows ? { columns, rows } : null;
  const nothing = isEmpty ?? (table ? chartIsEmpty(table.columns, table.rows, { allZero: emptyWhenAllZero }) : false);
  const text = summary ?? (table ? summarizeChart(title, table.columns, table.rows, labels.noData, locale) : undefined);
  const meta = [period, source && `Source: ${source}`, asOf && `As of ${asOf}`].filter(Boolean).join(" · ");
  const ready = state === "ready" && !nothing;
  const small = ready && n !== undefined && n < lowN;

  let body: ReactNode;
  if (state === "loading") body = <div role="status" aria-busy="true" aria-label={`Loading ${title}`}><Skeleton className="w-full" /><div style={{ height }} aria-hidden /></div>;
  else if (state === "error") body = <ErrorState source={error?.source ?? title} message={error?.message ?? "Try again in a moment."} retry={error?.retry} />;
  else if (nothing) body = <EmptyState variant="inline" title={empty?.title ?? "No data yet"} body={empty?.body} action={empty?.action} />;
  else {
    const plot = <>{legend && legend.length > 1 && <Legend className="mb-3" items={legend} />}{children}</>;
    body = table ? <ChartWithTable caption={title} columns={table.columns} rows={table.rows} labels={labels} defaultView={defaultView}>{plot}</ChartWithTable> : plot;
  }

  return (
    <div role="group" aria-labelledby={`${id}-t`} aria-describedby={text ? `${id}-s` : undefined} className={cn("min-w-0", className)} data-chart-state={nothing && state === "ready" ? "empty" : state}>
      {/* A hidden title is a plain element, not a heading: the card around the chart owns the heading outline. */}
      <header className={cn("mb-2", hideTitle && "sr-only")}>
        {hideTitle ? <div id={`${id}-t`}>{title}</div> : <H id={`${id}-t`} className="text-14 font-semibold text-ink">{title}</H>}
        {question && <p className="text-12 text-ink-3">{question}</p>}
      </header>
      {text && <p id={`${id}-s`} className="sr-only">{text}</p>}
      {body}
      {(meta || small) && (
        <footer className="mt-2 flex flex-wrap items-center gap-x-3 text-12 text-ink-3">
          {meta && <span>{meta}</span>}
          {small && <SmallSample threshold={lowN} />}
        </footer>
      )}
    </div>
  );
}
