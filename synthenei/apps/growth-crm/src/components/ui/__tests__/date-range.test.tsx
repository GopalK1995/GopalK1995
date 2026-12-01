import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DateRangeControl, hrefForRange } from "../date-range";
import { parseRange } from "@/lib/date-range";

const NOW = "2026-11-26T12:30:00Z";

describe("DateRangeControl (AUD-165)", () => {
  it("builds hrefs that keep other params and drop the default range", () => {
    expect(hrefForRange("/campaigns", { q: "a", range: "7d" }, "90d")).toBe("/campaigns?q=a&range=90d");
    expect(hrefForRange("/campaigns", { range: "7d" }, "30d")).toBe("/campaigns");
  });
  it("marks the current preset, links every preset and prints the window with IST day boundaries", () => {
    render(<DateRangeControl range={parseRange("mtd", NOW)} basePath="/analytics" params={{ range: "mtd" }} />);
    const nav = screen.getByRole("navigation", { name: "Date range" });
    expect(nav.querySelectorAll("a")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "This month" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "7 days" })).toHaveAttribute("href", "/analytics?range=7d");
    expect(screen.getByRole("link", { name: "30 days" })).toHaveAttribute("href", "/analytics");
    expect(screen.getByTestId("date-range-label")).toHaveTextContent("This month so far (IST), 1 Nov 2026 to 26 Nov 2026");
  });
});
