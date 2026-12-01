// AUD-150: the SQL-view path and the Node path must give the same dashboard readings on the same deals.
import { describe, expect, it } from "vitest";
import type { Deal } from "@/lib/data/types";
import { loadPipelineAgg, loadRepWon, pipelineAggFromRows, repWonFromRows } from "../aggregates";
import { stageFlow, tiles, type StageMap } from "../home";

const NOW = "2026-11-10T06:30:00.000Z";
const stages: StageMap = {
  new: { label: "New", order: 1, outcome: "open", slaHours: 24 }, quote: { label: "Quote", order: 2, outcome: "open" },
  won: { label: "Won", order: 3, outcome: "won" }, lost: { label: "Lost", order: 4, outcome: "lost" },
};
const deal = (o: Partial<Deal>): Deal => ({ id: "d", name: "D", accountId: "a1", leadId: "l1", ownerId: "r1", stage: "quote", value: 100000, seats: 1, plan: "Practice", probability: 0.5, createdAt: "2026-10-01T00:00:00Z", expectedClose: "2026-11-20", stageEnteredAt: "2026-11-09T00:00:00Z", ...o });
const fixture: Deal[] = [
  deal({ id: "1", stage: "new", value: 40000 }), deal({ id: "2", stage: "new", value: 60000, stageEnteredAt: "2026-11-01T00:00:00Z" }),
  deal({ id: "3", stage: "quote", value: 250000 }), deal({ id: "4", stage: "won", value: 500000, wonAt: "2026-11-03T06:00:00Z" }),
  deal({ id: "5", stage: "won", value: 120000, wonAt: "2026-10-03T06:00:00Z" }), deal({ id: "6", stage: "lost", value: 80000 }),
];
/** What v_pipeline_summary returns for a deal set: one row per stage (two pipelines share the keys), camelCased, numerics as strings. */
function viewRows(deals: Deal[]) {
  const rows = Object.keys(stages).flatMap((key) => [0, 1].map((pipe) => {
    const here = deals.filter((d) => d.stage === key && (pipe === 0 ? Number(d.id) % 2 === 1 : Number(d.id) % 2 === 0));
    return { key, deals: here.length, valueInr: String(here.reduce((a, d) => a + d.value, 0).toFixed(2)) };
  }));
  return rows;
}
const common = { leads: [], days: [], stages, now: NOW, slaHours: 24, converted: () => false, rooms: null };

describe("aggregate view path equals the Node path", () => {
  const agg = pipelineAggFromRows(viewRows(fixture));
  it("pipeline and win-rate tiles", () => {
    const ids = ["pipeline", "winrate"];
    expect(tiles(ids, { ...common, deals: fixture, agg })).toEqual(tiles(ids, { ...common, deals: fixture }));
  });
  it("stage flow count and value (weighted and stale still come from the rows)", () => {
    const a = stageFlow(fixture, stages, NOW, agg), b = stageFlow(fixture, stages, NOW);
    expect(a).toEqual(b);
  });
  it("a workspace with no open deals shows No data (null), not 0, on both paths", () => {
    const won = [deal({ id: "9", stage: "won", value: 10, wonAt: NOW })];
    const t = tiles(["pipeline"], { ...common, deals: won, agg: pipelineAggFromRows(viewRows(won)) });
    expect(t).toEqual(tiles(["pipeline"], { ...common, deals: won }));
    expect(t[0].value).toBeNull();
  });
  it("no rows means no aggregate, so the caller falls back to Node", () => { expect(pipelineAggFromRows([])).toBeNull(); });
  it("rep won value from the scorecard", () => {
    const rows = [{ repId: "r1", wonValueInr: "500000.00" }, { repId: "r2", wonValueInr: "0" }];
    const nodeWon = fixture.filter((d) => d.ownerId === "r1" && d.stage === "won" && d.wonAt?.startsWith("2026-11")).reduce((a, d) => a + d.value, 0);
    expect(repWonFromRows(rows, "r1")).toBe(nodeWon);
    expect(repWonFromRows(rows, "zz")).toBeNull();
  });
});

describe("loaders fall back to null", () => {
  const views = (over: Partial<Record<"pipelineSummary" | "repScorecard", () => Promise<Record<string, unknown>[]>>>) => ({ views: { pipelineSummary: async () => [], repScorecard: async () => [], funnelDaily: async () => [], ...over } });
  it("when the view is missing (query error)", async () => {
    const ds = views({ pipelineSummary: async () => { throw new Error("relation does not exist"); }, repScorecard: async () => { throw new Error("nope"); } });
    expect(await loadPipelineAgg(ds, "owner")).toBeNull();
    expect(await loadRepWon(ds, "r1")).toBeNull();
  });
  it("for mock sources (no views) and for sales reps", async () => {
    expect(await loadPipelineAgg({ views: undefined }, "owner")).toBeNull();
    expect(await loadPipelineAgg(views({ pipelineSummary: async () => viewRows(fixture) }), "sales_rep")).toBeNull();
    expect(await loadPipelineAgg(views({ pipelineSummary: async () => viewRows(fixture) }), "owner")).not.toBeNull();
  });
});
