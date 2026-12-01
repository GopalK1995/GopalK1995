import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const createLead = vi.fn(async () => ({ ok: true, message: "Saved" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../../actions", () => ({ createLead: (...a: unknown[]) => (createLead as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/components/ui/gate", () => ({ Gate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/ui/toast", () => ({ toastResult: vi.fn() }));
vi.mock("@/components/shell/providers", () => ({ useVocab: () => ({ ls: {} }) }));
vi.mock("../../_lib/strings", () => ({ lt: () => (k: string) => k }));
import { CreateLead, firstIssues } from "../create-lead";

afterEach(() => { cleanup(); createLead.mockClear(); });

describe("create lead: client-side validation and city list", () => {
  it("shows field errors without calling the server when the form is invalid", async () => {
    render(<CreateLead owners={[]} cities={["Chennai", "Madurai"]} />);
    fireEvent.click(screen.getByRole("button", { name: /create\.open/ }));
    fireEvent.change(screen.getByLabelText("create.name"), { target: { value: "Asha Rao" } });
    fireEvent.click(screen.getByRole("button", { name: "create.submit" }));
    await waitFor(() => expect(screen.getByText("Add a phone number or an email")).toBeTruthy());
    expect(createLead).not.toHaveBeenCalled();
  });
  it("offers the workspace cities as suggestions and submits a valid form", async () => {
    const { baseElement } = render(<CreateLead owners={[]} cities={["Chennai", "Madurai"]} />);
    fireEvent.click(screen.getByRole("button", { name: /create\.open/ }));
    expect([...baseElement.querySelectorAll("#cl-cities option")].map((o) => (o as HTMLOptionElement).value)).toEqual(["Chennai", "Madurai"]);
    fireEvent.change(screen.getByLabelText("create.name"), { target: { value: "Asha Rao" } });
    fireEvent.change(screen.getByLabelText("create.email"), { target: { value: "asha@firm.test" } });
    fireEvent.click(screen.getByRole("button", { name: "create.submit" }));
    await waitFor(() => expect(createLead).toHaveBeenCalledTimes(1));
  });
  it("keeps the first message per field", () => {
    expect(firstIssues([{ path: ["email"], message: "a" }, { path: ["email"], message: "b" }, { path: ["fullName"], message: "c" }])).toEqual({ email: "a", fullName: "c" });
  });
});
