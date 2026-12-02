"use client";
// How deep is the backlog and how old? Overdue tasks counted by days late (AUD-198, UXB-052), with the high-priority share of each
// bucket. Counts come from the rows the list shows, so it always agrees with the "N overdue" line above it. Hidden when nothing is late.
import { Chart } from "@/components/charts/chart";
import { BucketBars, type BucketRow } from "@/components/charts/bucket-bars";
import { OVERDUE_BOUNDS, bucketize, daysOverdue } from "@/lib/chart-data";
import type { TaskRow } from "./shared";

export function overdueBuckets(rows: Pick<TaskRow, "due" | "priority">[], nowMs: number): { rows: BucketRow[]; high: number[]; total: number } {
  const late = rows.map((r) => ({ d: daysOverdue(r.due, nowMs), high: r.priority === "high" })).filter((x): x is { d: number; high: boolean } => x.d !== null);
  const { counts } = bucketize(late.map((x) => x.d), OVERDUE_BOUNDS);
  const high = OVERDUE_BOUNDS.map((b) => late.filter((x) => x.high && x.d >= b.min && x.d < b.max).length);
  const tones = ["warn", "warn", "danger", "danger"] as const;
  return {
    rows: OVERDUE_BOUNDS.map((b, i) => ({ key: b.key, label: b.label, n: counts[i], tone: tones[i], sub: high[i] ? `${high[i]} high priority` : undefined })),
    high, total: late.length,
  };
}

export function OverdueAge({ rows, now }: { rows: TaskRow[]; now: string }) {
  const b = overdueBuckets(rows, new Date(now).getTime());
  if (b.total === 0) return null;
  const table = b.rows.map((r, i) => ({ age: r.label, n: r.n, high: b.high[i] }));
  return (
    <div className="mb-4 rounded-md border border-line bg-surface p-4" data-testid="overdue-age">
      <Chart title="Overdue tasks by days late" question={`${b.total} overdue ${b.total === 1 ? "task" : "tasks"}: how old are they?`} headingAs="h2" n={b.total} lowN={0} source="Tasks list"
        columns={[{ key: "age", header: "Days late" }, { key: "n", header: "Tasks", format: "num" }, { key: "high", header: "High priority", format: "num" }]} rows={table}>
        <BucketBars rows={b.rows} label="Overdue tasks by days late" />
      </Chart>
    </div>
  );
}
