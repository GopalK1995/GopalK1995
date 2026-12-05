import { describe, expect, it } from "vitest";
import { channelMix } from "../metrics";
import type { Lead } from "../types";

const lead = (channel: unknown) => ({ channel }) as unknown as Lead;

describe("channelMix (UX2-05)", () => {
  it("merges null, empty and unrecognised channel keys into one Unknown row, so no row is nameless", () => {
    const rows = channelMix([lead(null), lead(""), lead("made_up"), lead("unknown"), lead("whatsapp")], 4);
    expect(rows.every((r) => !!r.label)).toBe(true);
    expect(rows.find((r) => r.label === "Unknown")?.n).toBe(4);
    expect(rows.filter((r) => r.label === "Unknown")).toHaveLength(1);
  });
});
