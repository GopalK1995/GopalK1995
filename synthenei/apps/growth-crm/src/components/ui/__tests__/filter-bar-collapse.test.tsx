import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

let qs = "";
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/leads", useSearchParams: () => new URLSearchParams(qs) }));
import { FilterBar } from "../filter-bar";

const defs = ["a", "b", "c", "d"].map((k) => ({ key: k, label: k.toUpperCase(), options: [{ value: "1", label: "one" }] }));
afterEach(() => { cleanup(); qs = ""; });

describe("FilterBar collapseAfter", () => {
  it("shows only the first filters until More filters is pressed", () => {
    render(<FilterBar filters={defs} collapseAfter={2} />);
    expect(screen.queryByLabelText("C")).toBeNull();
    expect(screen.getByLabelText("B")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "More filters (2)" }));
    expect(screen.getByLabelText("C")).toBeTruthy();
    expect(screen.getByLabelText("D")).toBeTruthy();
  });
  it("opens by itself when a hidden filter is active, so an applied filter is never invisible", () => {
    qs = "d=1";
    render(<FilterBar filters={defs} collapseAfter={2} />);
    expect(screen.getByLabelText("D")).toBeTruthy();
  });
  it("is unchanged without the prop", () => {
    render(<FilterBar filters={defs} />);
    expect(screen.getByLabelText("D")).toBeTruthy();
    expect(screen.queryByText(/More filters/)).toBeNull();
  });
});
