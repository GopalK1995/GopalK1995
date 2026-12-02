// AUD-191 / AUD-193 / AUD-194: empty data is an empty state, charts are named figures, sparklines and ticks never lie or crash.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Chart } from "../chart";
import { ChartFrame } from "../kit";
import { evenTicks } from "../line-trend";
import { Sparkline } from "../sparkline";

afterEach(cleanup);
const pathD = (c: HTMLElement) => c.querySelector("path.draw-in")?.getAttribute("d") ?? ""; // the line, not the area under it
const ys = (d: string) => [...d.matchAll(/[ML][\d.]+,([\d.]+)/g)].map((m) => Number(m[1]));

describe("Sparkline", () => {
  it("renders for 0, 1 and 2 points with no NaN", () => {
    for (const data of [[], [5], [5, 7], [Number.NaN, 3]]) {
      const { container, unmount } = render(<Sparkline data={data} />);
      expect(container.innerHTML).not.toContain("NaN");
      unmount();
    }
  });
  it("draws a flat series as a flat line and does not stretch a near-flat one to the full height", () => {
    const flat = ys(pathD(render(<Sparkline data={[40, 40, 40]} />).container));
    expect(new Set(flat).size).toBe(1);
    cleanup();
    const near = ys(pathD(render(<Sparkline data={[100, 101, 100, 101]} />).container));
    expect(Math.max(...near) - Math.min(...near)).toBeLessThan(8); // box is 36 high; min-max stretch would give 30
    cleanup();
    const wide = ys(pathD(render(<Sparkline data={[0, 50, 100]} />).container));
    expect(Math.max(...wide) - Math.min(...wide)).toBeGreaterThan(25); // a real trend still fills the box
  });
});

describe("evenTicks", () => {
  it("is regular, keeps first and last, and drops repeated labels", () => {
    const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
    const t = evenTicks(days, (v) => v);
    expect(t.length).toBeLessThanOrEqual(6);
    expect(t[0]).toBe(days[0]);
    expect(t.at(-1)).toBe(days.at(-1));
    expect(evenTicks(["a", "a", "a", "b"], (v) => v)).toEqual(["a", "b"]);
    expect(evenTicks([], (v) => v)).toEqual([]);
  });
});

describe("ChartFrame", () => {
  it("is a named figure, not role=img, and names the Recharts surface", async () => {
    render(<ChartFrame label="Leads per day" height={100}><svg className="recharts-surface" role="application" /></ChartFrame>);
    expect(screen.getByRole("figure", { name: "Leads per day" })).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
    expect(document.querySelector("svg.recharts-surface")).toHaveAttribute("aria-label", "Leads per day");
  });
});

describe("<Chart> empty data", () => {
  const columns = [{ key: "d", header: "Day" }, { key: "n", header: "Leads", format: "num" as const }];
  it("shows the empty state and no plot when every value is zero (emptyWhenAllZero)", () => {
    render(<Chart title="Leads" columns={columns} rows={[{ d: "a", n: 0 }, { d: "b", n: 0 }]} emptyWhenAllZero empty={{ title: "No leads yet" }}><div data-testid="plot" /></Chart>);
    expect(screen.getByText("No leads yet")).toBeInTheDocument();
    expect(screen.queryByTestId("plot")).toBeNull();
  });
  it("keeps the plot when there is real data", () => {
    render(<Chart title="Leads" columns={columns} rows={[{ d: "a", n: 0 }, { d: "b", n: 3 }]} emptyWhenAllZero><div data-testid="plot" /></Chart>);
    expect(screen.getByTestId("plot")).toBeInTheDocument();
  });
});
