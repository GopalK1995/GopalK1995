import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/shell/providers", () => ({ useVocab: () => ({}) }));
vi.mock("@/lib/vertical", () => ({ localize: (_v: unknown, t: string) => t }));
import { Funnel, funnelWidth } from "../funnel";
import { ShareBars, rankShares } from "../share-bars";

afterEach(cleanup);

describe("funnel scale (AUD-195)", () => {
  it("is linear: 8 of 63 draws about 13%", () => {
    expect(funnelWidth(8, 63)).toBeCloseTo(12.7, 1);
    expect(funnelWidth(63, 63)).toBe(100);
    expect(funnelWidth(31.5, 63)).toBeCloseTo(50, 5);
  });
  it("keeps a sliver for a tiny non-zero step, draws nothing for zero or bad input", () => {
    expect(funnelWidth(1, 10000)).toBe(1.5);
    expect(funnelWidth(0, 63)).toBe(0);
    expect(funnelWidth(Number.NaN, 63)).toBe(0);
    expect(funnelWidth(5, 0)).toBe(0);
  });
  it("renders the linear width on the bar", () => {
    const steps = [{ key: "a", label: "Visits", n: 63, step: 1, cum: 1 }, { key: "b", label: "Leads", n: 8, step: 8 / 63, cum: 8 / 63 }];
    const { container } = render(<Funnel steps={steps} mutedSteps={0} note={null} />);
    const bars = Array.from(container.querySelectorAll<HTMLElement>(".grow-x")).map((b) => parseFloat(b.style.width));
    expect(bars[0]).toBe(100);
    expect(bars[1]).toBeCloseTo(12.7, 1);
  });
});

describe("share bars replace the donut (AUD-195)", () => {
  const data = [{ key: "b", label: "Beta", n: 10 }, { key: "other", label: "Other", n: 50 }, { key: "a", label: "Alpha", n: 30 }];
  it("sorts largest first with Other last, and treats bad numbers as 0", () => {
    expect(rankShares(data).map((r) => r.key)).toEqual(["a", "b", "other"]);
    expect(rankShares([{ key: "x", label: "X", n: Number.NaN }])[0].n).toBe(0);
    expect(rankShares(Array.from({ length: 8 }, (_, i) => ({ key: `k${i}`, label: `K${i}`, n: i }))).length).toBe(5);
  });
  it("shows count and share, and the total line", () => {
    render(<ShareBars label="Mix" data={data} total={{ value: "90", label: "leads" }} />);
    expect(screen.getByRole("img", { name: "Mix" })).toBeTruthy();
    expect(screen.getByText("(33%)")).toBeTruthy();
    expect(screen.getByText("90")).toBeTruthy();
  });
  it("does not divide by zero when everything is 0", () => {
    render(<ShareBars label="Empty" data={[{ key: "a", label: "A", n: 0 }]} />);
    expect(screen.getByText("No data")).toBeTruthy();
  });
});

describe("reduced motion (AUD-195)", () => {
  const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
  it("switches off the CSS-only chart animations and zeroes the rest", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.stagger > \*, \.grow-x, \.draw-in, \.spin-in \{ animation: none; \} \}/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*animation-duration: 0\.001ms/);
  });
});
