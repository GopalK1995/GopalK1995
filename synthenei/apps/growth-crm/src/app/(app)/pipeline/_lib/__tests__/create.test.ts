// QA 3 Dec 2026: "Converted to deal" changed the lead only, so no deal existed and /pipeline stayed empty.
import { describe, expect, it } from "vitest";
import { createDealsRepo } from "@/lib/db/repo/deals";
import { mockDb, ok } from "@/lib/db/__tests__/mock";
import type { Lead } from "@/lib/db/repo/types";
import type { Pipeline } from "@/lib/metadata/pipelines";
import { ensureDealForLead, entryStage } from "../create";

const stage = (id: string, outcome: "open" | "won", position: number) => ({ id, key: id, outcome, position, archived: false }) as unknown as Pipeline["stages"][number];
const pipes = [{ id: "P1", key: "sales", isDefault: true, archived: false, stages: [stage("S-won", "won", 0), stage("S1", "open", 1), stage("S2", "open", 2)] }] as unknown as Pipeline[];
const lead = { id: "L1", fullName: "Asha Rao", firmName: "Rao & Co", ownerId: null, accountId: null, contactId: null } as unknown as Lead;
const repo = (results: Parameters<typeof mockDb>[0]) => { const { db, calls } = mockDb(results); return { deals: createDealsRepo(() => Promise.resolve(db)), calls }; };

describe("converting a lead", () => {
  it("creates one deal in the first open stage, owned by the caller when the lead has no owner", async () => {
    const { deals, calls } = repo([ok([]), ok({ id: "D1" })]);
    expect(await ensureDealForLead(deals, "W", "U", lead, pipes)).toEqual({ created: true });
    const ins = calls[1].ops.find(([o]) => o === "insert")![1][0] as Record<string, unknown>;
    expect(ins).toMatchObject({ workspace_id: "W", lead_id: "L1", stage_id: "S1", pipeline_id: "P1", owner_id: "U", name: "Rao & Co" });
  });
  it("never adds a second deal for the same lead", async () => {
    const { deals, calls } = repo([ok([{ id: "D1" }])]);
    expect(await ensureDealForLead(deals, "W", "U", lead, pipes)).toEqual({ created: false });
    expect(calls).toHaveLength(1);
  });
  it("refuses when the workspace has no stored pipeline", () => {
    expect(() => entryStage([])).toThrow();
    expect(() => entryStage([{ ...pipes[0], stages: [stage("cfg:sales:new", "open", 0)] }])).toThrow();
  });
});
