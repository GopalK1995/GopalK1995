import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Select } from "../controls";

// jsdom lacks the pointer and scroll APIs Radix Select calls when it opens.
beforeAll(() => {
  const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.hasPointerCapture ??= () => false;
  proto.setPointerCapture ??= () => undefined;
  proto.releasePointerCapture ??= () => undefined;
  proto.scrollIntoView ??= () => undefined;
  (globalThis as unknown as Record<string, unknown>).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(cleanup);

const open = (el: HTMLElement) => fireEvent.keyDown(el, { key: "Enter" });
const fd = (form: HTMLFormElement) => Object.fromEntries(new FormData(form).entries());

describe("Select (AUD-123)", () => {
  const opts = [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }];

  it("posts name + defaultValue with a native form and follows the user's choice", () => {
    const { container } = render(<form><Select name="plan" defaultValue="b" options={opts} aria-label="Plan" /></form>);
    const form = container.querySelector("form")!;
    expect(fd(form)).toEqual({ plan: "b" });
    open(screen.getByRole("combobox", { name: "Plan" }));
    fireEvent.click(screen.getByRole("option", { name: "Alpha" }));
    expect(fd(form)).toEqual({ plan: "a" });
  });

  it("maps the empty value to a real choice and posts it as an empty string", () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <form><Select name="owner" defaultValue="" onValueChange={onValueChange} options={[{ value: "", label: "Unassigned" }, { value: "u1", label: "Asha" }]} aria-label="Owner" /></form>,
    );
    const form = container.querySelector("form")!;
    expect(screen.getByRole("combobox", { name: "Owner" }).textContent).toContain("Unassigned");
    expect(fd(form)).toEqual({ owner: "" });
    open(screen.getByRole("combobox", { name: "Owner" }));
    fireEvent.click(screen.getByRole("option", { name: "Asha" }));
    expect(onValueChange).toHaveBeenLastCalledWith("u1");
    expect(fd(form)).toEqual({ owner: "u1" });
  });

  it("required blocks submit until a value is chosen (native validity)", () => {
    const { container } = render(<form><Select name="reason" required placeholder="Choose" options={opts} aria-label="Reason" /></form>);
    const form = container.querySelector("form")!;
    expect(screen.getByRole("combobox", { name: "Reason" }).getAttribute("aria-required")).toBe("true");
    expect(form.checkValidity()).toBe(false);
    open(screen.getByRole("combobox", { name: "Reason" }));
    fireEvent.click(screen.getByRole("option", { name: "Beta" }));
    expect(form.checkValidity()).toBe(true);
  });

  it("renders groups with labels and passes data-* attributes to the trigger", () => {
    render(<Select data-cy="plan-select" aria-label="Plan" groups={[{ label: "Paid", options: [opts[0]] }, { label: "Free", options: [opts[1]] }]} />);
    const trigger = screen.getByRole("combobox", { name: "Plan" });
    expect(trigger.getAttribute("data-cy")).toBe("plan-select");
    open(trigger);
    expect(screen.getByText("Paid")).toBeTruthy();
    expect(screen.getByText("Free")).toBeTruthy();
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("searchable filters options by label and shows an empty note", () => {
    render(<Select searchable searchPlaceholder="Filter" noResultsLabel="Nothing" aria-label="City" options={[{ value: "blr", label: "Bengaluru" }, { value: "maa", label: "Chennai" }, { value: "cbe", label: "Coimbatore" }]} />);
    open(screen.getByRole("combobox", { name: "City" }));
    const box = screen.getByRole("searchbox", { name: "Filter" });
    fireEvent.change(box, { target: { value: "co" } });
    const list = screen.getAllByRole("option").map((o) => o.textContent);
    expect(list).toEqual(["Coimbatore"]);
    fireEvent.change(box, { target: { value: "zzz" } });
    expect(within(document.body).queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByRole("status").textContent).toBe("Nothing");
  });

  it("controlled value still works with the legacy props", () => {
    const { rerender } = render(<Select value="a" options={opts} aria-label="X" />);
    expect(screen.getByRole("combobox", { name: "X" }).textContent).toContain("Alpha");
    rerender(<Select value="b" options={opts} aria-label="X" />);
    expect(screen.getByRole("combobox", { name: "X" }).textContent).toContain("Beta");
  });
});
