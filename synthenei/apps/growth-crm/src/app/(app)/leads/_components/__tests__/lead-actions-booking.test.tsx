// QA 5 Dec 2026: the booking dialog promised a Meet it never made, stayed open, and a second submit booked twice.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
let release: () => void = () => {};
const scheduleDemo = vi.fn(() => new Promise<{ ok: true; message: string }>((res) => { release = () => res({ ok: true, message: "Booking saved in the CRM" }); }));
vi.mock("../../actions", () => ({ logEmail: vi.fn(), logCall: vi.fn(), changeStatus: vi.fn(), assignLeads: vi.fn(), scheduleDemo: (...a: unknown[]) => (scheduleDemo as (...x: unknown[]) => unknown)(...a), sendWhatsApp: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn(), toastResult: vi.fn() }));
vi.mock("@/components/ui/gate", () => ({ Gate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("../perm", () => ({ usePerm: () => "no" }));
vi.mock("@/components/shell/providers", async () => {
  const { vocabFor } = await import("@/lib/vertical");
  const v = vocabFor({ id: "t", vertical: "legal" } as never);
  return { useVocab: () => v, useSession: () => ({ demo: false, tenant: { name: "Acme" } }) };
});

import { LeadActions } from "../../[id]/_components/lead-actions";

const lead = { id: "L1", name: "Asha Rao", firm: "Rao & Co", email: "a@b.in", consentWa: false, ownerId: "u", today: "2026-12-03", tomorrow: "2026-12-04", version: 3 };
afterEach(() => { cleanup(); refresh.mockClear(); scheduleDemo.mockClear(); });

describe("schedule booking dialog", () => {
  it("states plainly that nothing reaches a calendar when it is not connected", () => {
    render(<LeadActions lead={lead} owners={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /Schedule demo/ }));
    expect(screen.getByRole("note").textContent).toMatch(/Google Calendar is not connected: this saves the booking and a reminder task in the CRM only\. No calendar invite or Meet link is sent\./);
  });
  it("submits once even if submitted twice, then closes and refreshes", async () => {
    render(<LeadActions lead={lead} owners={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /Schedule demo/ }));
    const form = screen.getByRole("note").closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(scheduleDemo).toHaveBeenCalledTimes(1);
    release();
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("note")).toBeNull()); // dialog closed
  });
});
