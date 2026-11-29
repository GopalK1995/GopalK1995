import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const accept = vi.fn();
vi.mock("../actions", () => ({ acceptInvitationAction: (...a: unknown[]) => accept(...a) }));

import { AcceptCard } from "../accept-card";

const labels = { invited: "", accept: "Accept", accepting: "Accepting…", error: "We could not accept this invitation." };
const assign = vi.fn();
beforeEach(() => {
  accept.mockReset(); assign.mockReset();
  Object.defineProperty(window, "location", { value: { ...window.location, assign }, writable: true, configurable: true });
});

describe("AcceptCard", () => {
  it("accepts, then opens the workspace the server chose", async () => {
    accept.mockResolvedValue({ ok: true, message: "ok", data: { to: "/dashboard", workspaceId: "w1", accepted: 1, blocked: 0 } });
    render(<AcceptCard id="i1" text="Invited to Acme as Sales rep." next="" labels={labels} />);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/dashboard"));
    expect(accept).toHaveBeenCalledWith({ id: "i1", next: null });
  });
  it("shows a neutral error and stays put when accepting fails (also the 0037-not-applied case)", async () => {
    accept.mockResolvedValue({ ok: false, code: "error", message: "x" });
    render(<AcceptCard id="i1" text="t" next="/leads" labels={labels} />);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not accept");
    expect(assign).not.toHaveBeenCalled();
    expect(accept).toHaveBeenCalledWith({ id: "i1", next: "/leads" });
  });
});
