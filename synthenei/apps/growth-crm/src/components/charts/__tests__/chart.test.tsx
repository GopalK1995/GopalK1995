import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Chart, chartIsEmpty, summarizeChart } from "../chart";
import { Legend } from "../kit";

afterEach(cleanup);
const columns = [{ key: "week", header: "Week" }, { key: "paid", header: "Paid", format: "num" as const }, { key: "organic", header: "Organic", format: "num" as const }];
const rows = [{ week: "7 Nov", paid: 1200, organic: null }, { week: "14 Nov", paid: 300, organic: 340 }, { week: "21 Nov", paid: 0, organic: 0 }];

describe("chartIsEmpty", () => {
  it("is empty with no rows or only missing values; a real zero is data unless asked", () => {
    expect(chartIsEmpty(columns, [])).toBe(true);
    expect(chartIsEmpty(columns, [{ week: "a", paid: null, organic: Number.NaN }])).toBe(true);
    expect(chartIsEmpty(columns, rows)).toBe(false);
    const zeros = [{ week: "a", paid: 0, organic: 0 }];
    expect(chartIsEmpty(columns, zeros)).toBe(false);
    expect(chartIsEmpty(columns, zeros, { allZero: true })).toBe(true);
  });
});

describe("summarizeChart", () => {
  it("is generated from the data and never turns a missing value into 0", () => {
    const s = summarizeChart("Leads", columns, rows);
    expect(s).toContain("3 rows");
    expect(s).toContain("Paid: latest 0, low 0, high 1,200.");
    expect(s).toContain("Organic: latest 0, low 0, high 340, 1 no data.");
    expect(s).not.toContain("NaN");
  });
  it("says No data for an all-missing column", () => {
    expect(summarizeChart("x", columns, [{ week: "a", paid: 1, organic: null }])).toContain("Organic: No data.");
  });
});

describe("<Chart>", () => {
  it("names the group by its title, describes it with the generated summary, and toggles to a table", () => {
    render(<Chart title="Leads per week" question="Is the pipeline filling?" columns={columns} rows={rows}><div data-testid="plot" /></Chart>);
    const g = screen.getByRole("group", { name: "Leads per week" });
    const desc = g.getAttribute("aria-describedby")!;
    expect(document.getElementById(desc)!.textContent).toContain("Paid: latest 0");
    expect(screen.getByRole("heading", { name: "Leads per week" })).toBeInTheDocument();
    expect(screen.getByText("Is the pipeline filling?")).toBeInTheDocument();
    expect(screen.getByTestId("plot")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.queryByTestId("plot")).toBeNull();
    expect(within(screen.getByRole("table", { name: "Leads per week" })).getAllByText("No data")).toHaveLength(1);
  });
  it("hideTitle keeps the accessible name but renders no heading", () => {
    render(<Chart title="Cost" hideTitle columns={columns} rows={rows}><div /></Chart>);
    expect(screen.getByRole("group", { name: "Cost" })).toBeInTheDocument();
    expect(screen.queryByRole("heading")).toBeNull();
  });
  it("shows the empty state naming the missing input instead of the plot", () => {
    render(<Chart title="Leads" columns={columns} rows={[]} empty={{ title: "No leads in this period", body: "Widen the date range." }}><div data-testid="plot" /></Chart>);
    expect(screen.queryByTestId("plot")).toBeNull();
    expect(screen.getByText("No leads in this period")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Table" })).toBeNull();
    expect(screen.getByRole("group", { name: "Leads" })).toHaveAttribute("data-chart-state", "empty");
  });
  it("isEmpty={false} keeps the plot even when rows are empty (callers that own empty handling)", () => {
    render(<Chart title="Leads" columns={columns} rows={[]} isEmpty={false}><div data-testid="plot" /></Chart>);
    expect(screen.getByTestId("plot")).toBeInTheDocument();
  });
  it("loading is busy with no plot; error names the source and offers retry", () => {
    const { rerender } = render(<Chart title="Leads" state="loading" columns={columns} rows={rows}><div data-testid="plot" /></Chart>);
    expect(screen.getByRole("status", { name: "Loading Leads" })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByTestId("plot")).toBeNull();
    rerender(<Chart title="Leads" state="error" error={{ source: "lead totals", message: "Timed out.", retry: <button>Retry</button> }} columns={columns} rows={rows}><div data-testid="plot" /></Chart>);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load lead totals");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByTestId("plot")).toBeNull();
  });
  it("footer shows period, source, as-of and a small-sample note below lowN only", () => {
    const { rerender } = render(<Chart title="L" columns={columns} rows={rows} period="Last 3 weeks" source="CRM" asOf="2 Dec, 10:30 IST" n={3}><div /></Chart>);
    expect(screen.getByText("Last 3 weeks · Source: CRM · As of 2 Dec, 10:30 IST")).toBeInTheDocument();
    expect(screen.getByText("Small sample")).toBeInTheDocument();
    rerender(<Chart title="L" columns={columns} rows={rows} n={50}><div /></Chart>);
    expect(screen.queryByText("Small sample")).toBeNull();
  });
  it("renders a legend with non-colour markers when there is more than one series", () => {
    const { container } = render(<Chart title="L" columns={columns} rows={rows} legend={[{ label: "Paid", color: "var(--chart-1)", marker: "circle" }, { label: "Organic", color: "var(--chart-2)", marker: "square" }]}><div /></Chart>);
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(container.querySelectorAll("li svg path")).toHaveLength(2);
  });
});

describe("Legend marker", () => {
  it("uses the marker shape instead of a colour-only swatch", () => {
    const { container } = render(<Legend items={[{ label: "A", color: "var(--chart-1)", marker: "triangle" }]} />);
    expect(container.querySelector("li svg path")).not.toBeNull();
    expect(container.querySelector("li span.inline-block")).toBeNull();
  });
});
