import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { dailyBySource, spendVsLeads, syncStrips } from "@/lib/chart-data-200";
import { AuditActivity } from "@/lib/audit/ui/activity-chart";
import { SyncStrip } from "../../../app/(app)/data-health/_components/sync-strip";
import { TeamChart } from "../../../app/(app)/analytics/_components/team-chart";
import { LeadMultiples, SeatBullet, SeatBullets } from "../../../app/admin/_components/overview-charts";
import { DEFAULT_CHART_TABLE_LABELS } from "../chart-table";

afterEach(cleanup);
const toTable = () => fireEvent.click(screen.getByRole("button", { name: "Table" }));

describe("spendVsLeads", () => {
  it("uses the median cost per lead, flags dear and lead-less spend, and leaves out rows without spend", () => {
    const r = spendVsLeads([
      { id: "a", label: "A", spend: 100, leads: 10 }, { id: "b", label: "B", spend: 200, leads: 10 }, { id: "c", label: "C", spend: 900, leads: 10 },
      { id: "d", label: "D", spend: 50, leads: 0 }, { id: "e", label: "E", spend: 0, leads: 5 }, { id: "f", label: "F", spend: Number.NaN, leads: 1 },
    ]);
    expect(r.medianCpl).toBe(20);
    expect(r.excluded).toBe(2);
    expect(r.points.filter((p) => p.outlier).map((p) => p.id)).toEqual(["c", "d"]);
    expect(r.points.find((p) => p.id === "d")!.cpl).toBeNull();
  });
  it("has no median when nothing has both spend and leads", () => {
    expect(spendVsLeads([{ id: "d", label: "D", spend: 50, leads: 0 }]).medianCpl).toBeNull();
  });
});

describe("sync strip", () => {
  const runs = [
    { id: "1", source: "meta", at: "2026-12-01T00:00:00Z", status: "success" as const },
    { id: "2", source: "meta", at: "2026-12-02T00:00:00Z", status: "failed" as const },
    { id: "3", source: "ga4", at: "2026-12-01T12:00:00Z", status: "failed" as const },
    { id: "4", source: "ga4", at: "bad", status: "success" as const },
  ];
  it("places runs on one shared axis and finds the last good run", () => {
    const s = syncStrips(runs, (x) => x);
    expect(s.strips.map((x) => x.key)).toEqual(["meta", "ga4"]);
    expect(s.strips[0].dots.map((d) => d.pos)).toEqual([0, 100]);
    expect(s.strips[1].dots).toHaveLength(1);
    expect(s.strips[1].lastGood).toBeNull();
  });
  it("renders the strip with a table toggle, and an empty state with no runs", () => {
    render(<SyncStrip runs={runs.slice(0, 3)} names={{ meta: "Meta", ga4: "GA4" }} now="2026-12-02T06:00:00Z" />);
    expect(screen.getByText("No good run shown")).toBeTruthy();
    toTable();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(4);
    cleanup();
    render(<SyncStrip runs={[]} names={{}} now="2026-12-02T06:00:00Z" />);
    expect(screen.getByText("No sync runs yet")).toBeTruthy();
  });
});

describe("audit activity", () => {
  const rows = [{ at: "2026-12-01T20:00:00Z", source: "job" }, { at: "2026-12-02T01:00:00Z", source: "job" }, { at: "2026-12-01T05:00:00Z", source: "ui" }];
  it("groups by IST day and orders sources by volume", () => {
    const r = dailyBySource(rows);
    expect(r.days.map((d) => [d.day, d.total])).toEqual([["2026-12-01", 1], ["2026-12-02", 2]]);
    expect(r.sources).toEqual(["job", "ui"]);
  });
  it("links each source to its filter and offers the table", () => {
    render(<AuditActivity rows={rows} hasMore={false} hrefFor={(s) => `/settings/audit?source=${s}`} />);
    expect(screen.getByRole("link", { name: "job" }).getAttribute("href")).toBe("/settings/audit?source=job");
    toTable();
    expect(screen.getByRole("table")).toBeTruthy();
  });
});

describe("team bullets", () => {
  it("shows No target set for a rep without a target and the same rows in the table", () => {
    render(<TeamChart caption="Won against target" pace={0.5} tableLabels={DEFAULT_CHART_TABLE_LABELS} headers={{ rep: "Rep", won: "Won", target: "Target", attain: "Share" }}
      rows={[{ id: "a", name: "Asha", won: 50, target: 100 }, { id: "b", name: "Ben", won: 0, target: null }]} />);
    expect(screen.getByText("No target set")).toBeTruthy();
    expect(screen.getByRole("meter", { name: "Asha" })).toBeTruthy();
    toTable();
    expect(screen.getByRole("table").textContent).toContain("No data");
    expect(screen.getByRole("table").textContent).not.toContain("NaN");
  });
});

describe("admin overview", () => {
  it("draws a seat meter only when there is a limit", () => {
    render(<SeatBullets rows={[{ id: "a", name: "A", used: 9, limit: 12 }, { id: "b", name: "B", used: 3, limit: null }]}><SeatBullet used={9} limit={12} /><SeatBullet used={3} limit={null} /></SeatBullets>);
    expect(screen.getAllByRole("meter")).toHaveLength(1);
    expect(screen.getByText("No seat limit on this plan")).toBeTruthy();
    toTable();
    expect(screen.getByRole("table")).toBeTruthy();
  });
  it("keeps each tenant on its own scale and never turns an unread count into 0", () => {
    render(<LeadMultiples groups={[{ tenant: "Law", workspaces: [{ id: "1", name: "Chennai", leads: 52 }, { id: "2", name: "Madurai", leads: null }] }, { tenant: "Stay", workspaces: [{ id: "3", name: "Hill", leads: 9 }] }]} />);
    expect(screen.getByText("No data")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Stay" })).toBeTruthy();
  });
});
