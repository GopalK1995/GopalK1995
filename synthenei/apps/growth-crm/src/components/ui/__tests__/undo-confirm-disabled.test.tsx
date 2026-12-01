import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster, UNDO_MS, toastUndo } from "../toast";
import { ConfirmDialog } from "../confirm-dialog";
import { DisabledReason } from "../disabled-reason";
import { Button } from "../button";
import { Field, Input, Textarea } from "../form";
import { Gated } from "@/app/(app)/accounts/_components/gated";

vi.mock("motion/react", async () => {
  const React = await import("react");
  const strip = ({ initial: _i, animate: _a, exit: _e, transition: _t, layout: _l, ...rest }: Record<string, unknown>) => rest;
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    motion: { div: (p: Record<string, unknown>) => React.createElement("div", strip(p)) },
    m: { div: (p: Record<string, unknown>) => React.createElement("div", strip(p)) },
    useReducedMotion: () => false,
  };
});

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("toastUndo (AUD-132)", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  it("offers Undo on success, runs the revert once and dismisses the toast", () => {
    const undo = vi.fn();
    render(<Toaster />);
    act(() => { toastUndo({ ok: true, message: "Done: Call Asha" }, undo); });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByTestId("toast")).toHaveLength(0);
  });
  it("stays up longer than a plain toast", () => {
    render(<Toaster />);
    act(() => { toastUndo({ ok: true, message: "Moved" }, () => {}); });
    act(() => { vi.advanceTimersByTime(UNDO_MS - 100); });
    expect(screen.queryAllByTestId("toast")).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.queryAllByTestId("toast")).toHaveLength(0);
  });
  it("hides Undo when the action failed or there is nothing to revert", () => {
    render(<Toaster />);
    act(() => { toastUndo({ ok: false, message: "Could not save" }, vi.fn()); });
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(screen.getByTestId("toast")).toHaveAttribute("data-variant", "error");
    act(() => { toastUndo({ ok: true, message: "Reassigned" }, undefined); });
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
});

describe("ConfirmDialog (AUD-132)", () => {
  it("is an alertdialog; confirm runs the action and closes, cancel does not run it", async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(<ConfirmDialog open onOpenChange={onOpenChange} title="Void INV-1" description="This cannot be undone." confirmLabel="Void" onConfirm={onConfirm} />);
    expect(screen.getByRole("alertdialog", { name: "Void INV-1" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
  it("renders nothing when closed", () => {
    render(<ConfirmDialog open={false} onOpenChange={() => {}} title="T" confirmLabel="Go" onConfirm={() => {}} />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("DisabledReason (AUD-078)", () => {
  it("keeps the control focusable with aria-disabled, links the reason, and swallows clicks", () => {
    const onClick = vi.fn();
    const { container } = render(<DisabledReason reason="Needs the leads.export permission"><Button onClick={onClick}>Export</Button></DisabledReason>);
    const b = screen.getByRole("button", { name: "Export" });
    expect(b).toHaveAttribute("aria-disabled", "true");
    expect(b).not.toBeDisabled();
    expect(document.getElementById(b.getAttribute("aria-describedby")!)).toHaveTextContent("Needs the leads.export permission");
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
    expect(container.querySelector("[tabindex]")).toBeNull();
  });
  it("shows the reason as visible text when asked, sr-only otherwise", () => {
    const { rerender } = render(<DisabledReason reason="Name the segment first"><Button>Save</Button></DisabledReason>);
    expect(screen.getByText("Name the segment first")).toHaveClass("sr-only");
    rerender(<DisabledReason reason="Name the segment first" visible><Button>Save</Button></DisabledReason>);
    expect(screen.getByText("Name the segment first")).not.toHaveClass("sr-only");
    expect(screen.getByTestId("disabled-reason-text")).toBeTruthy();
  });
  it("leaves the control untouched with no reason", () => {
    render(<DisabledReason reason={null}><Button>Go</Button></DisabledReason>);
    expect(screen.getByRole("button", { name: "Go" })).not.toHaveAttribute("aria-disabled");
  });
  it("Gated uses it instead of an unnamed tabindex span", () => {
    const { container } = render(<Gated v={{ ok: false, reason: "Only the owner can delete" } as never}><Button>Delete</Button></Gated>);
    expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute("aria-disabled", "true");
    expect(container.querySelector("span[tabindex]")).toBeNull();
  });
});

describe("Field and inputs (AUD-076)", () => {
  it("Input and Textarea expose required and invalid outside Field", () => {
    render(<><Input aria-label="a" required invalid /><Textarea aria-label="b" required invalid /></>);
    for (const el of [screen.getByLabelText("a"), screen.getByLabelText("b")]) {
      expect(el).toHaveAttribute("aria-required", "true");
      expect(el).toHaveAttribute("aria-invalid", "true");
    }
  });
  it("Field keeps the control's own id and aria-describedby", () => {
    render(<><p id="hint">Use your work address</p><Field label="Email" error="Required" help="Shown on invoices"><Input id="mine" aria-describedby="hint" /></Field></>);
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input.id).toBe("mine");
    const ids = input.getAttribute("aria-describedby")!.split(" ");
    expect(ids).toContain("hint");
    expect(ids).toHaveLength(3);
    expect(screen.getByText("Email").closest("label")).toHaveAttribute("for", "mine");
  });
  it("render-function children receive required, invalid and describedby", () => {
    render(<Field label="Code" required error="Six digits">{(p) => <input {...p} />}</Field>);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Six digits");
  });
});
