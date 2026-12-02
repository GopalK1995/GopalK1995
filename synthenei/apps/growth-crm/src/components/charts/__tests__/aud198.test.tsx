import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BucketBars } from "../bucket-bars";
import { HeatGrid } from "../heat-grid";
import { overdueBuckets } from "../../../app/(app)/tasks/_components/overdue-age";
import { leadAgeRows } from "../../../app/(app)/leads/_components/lead-insights";
import { sizeRows } from "../../../app/(app)/audience/_components/size-bars";

afterEach(cleanup);
const NOW = Date.parse("2026-12-02T10:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86400e3).toISOString();

describe("BucketBars", () => {
  it("prints every count and never draws a bar for 0 or NaN", () => {
    const { container } = render(<BucketBars label="Age" rows={[{ key: "a", label: "A", n: 4 }, { key: "b", label: "B", n: 0 }, { key: "c", label: "C", n: Number.NaN }]} />);
    const bars = Array.from(container.querySelectorAll<HTMLElement>("li > span:nth-child(2) > span")).map((b) => b.style.width);
    expect(bars).toEqual(["100%", "0%", "0%"]);
    expect(screen.getByText("4")).toBeTruthy();
  });
});

describe("HeatGrid", () => {
  it("shows the count in each cell and a dot for none", () => {
    render(<HeatGrid label="Source by stage" rowHeader="Source" rows={["Web"]} cols={[{ key: "new", label: "New" }, { key: "won", label: "Won" }]} cells={{ Web: { new: 7 } }} max={7} />);
    expect(screen.getByText("7")).toBeTruthy();
    expect(screen.getByLabelText("none")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Won" })).toBeTruthy();
  });
});

describe("overdue age (tasks)", () => {
  it("buckets only overdue tasks and counts high priority per bucket", () => {
    const rows = [
      { due: ago(2), priority: "high" as const }, { due: ago(10), priority: "normal" as const }, { due: ago(20), priority: "high" as const }, { due: ago(45), priority: "low" as const },
      { due: new Date(NOW + 86400e3).toISOString(), priority: "high" as const },
    ];
    const b = overdueBuckets(rows, NOW);
    expect(b.rows.map((r) => r.n)).toEqual([1, 1, 1, 1]);
    expect(b.high).toEqual([1, 0, 1, 0]);
    expect(b.total).toBe(4);
  });
  it("is empty when nothing is late", () => {
    expect(overdueBuckets([{ due: new Date(NOW + 1000).toISOString(), priority: "high" }], NOW).total).toBe(0);
  });
});

describe("lead age (leads)", () => {
  it("counts open leads by age with the SLA-breached share, and reports leads it cannot place", () => {
    const leads = [
      { createdAt: ago(0.2), open: true, breached: false }, { createdAt: ago(2), open: true, breached: true }, { createdAt: ago(9), open: true, breached: true },
      { createdAt: "garbage", open: true, breached: false }, { createdAt: ago(5), open: false, breached: false },
    ];
    const r = leadAgeRows(leads, NOW);
    expect(r.counts).toEqual([1, 1, 0, 1]);
    expect(r.breached).toEqual([0, 1, 0, 1]);
    expect(r.skipped).toBe(1);
    expect(r.total).toBe(3);
  });
});

describe("segment size bars (audience)", () => {
  it("has no base row when the workspace total is unknown", () => {
    expect(sizeRows(10, null, 4).map((r) => r.label)).toEqual(["Can be contacted"]);
    expect(sizeRows(10, 100, 4).map((r) => r.label)).toEqual(["Matching", "Can be contacted"]);
  });
});
