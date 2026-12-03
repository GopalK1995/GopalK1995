import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
const logCall = vi.fn(async () => ({ ok: true as const, message: "Call logged" }));
vi.mock("@/app/(app)/leads/actions", () => ({ logCall: (...a: unknown[]) => (logCall as (...x: unknown[]) => unknown)(...a), scheduleDemo: vi.fn() }));
let demo = false;
vi.mock("@/components/shell/providers", () => ({
  useSession: () => ({ role: "sales_rep", support: false, demo }),
  useVocab: () => ({ qa: { demoBtn: "Schedule demo", demoTitle: "Schedule a demo", demoModes: ["Phone"], consentMsg: "" }, waQuick: [], wa: [{ id: "t1", lang: "English", body: "Hi {{1}}" }] }),
}));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn(), toastResult: vi.fn() }));
import { LogCallDialog, QuickActions } from "../quick-actions";

afterEach(() => { cleanup(); logCall.mockClear(); demo = false; });

describe("Quick-log call form (AUD-094)", () => {
  it("opens with nothing preselected and no invented notes or dates", () => {
    render(<LogCallDialog t={{ leadId: "L1", leadName: "Asha Rao" }} trigger={<button>Log call</button>} />);
    fireEvent.click(screen.getByText("Log call"));
    expect((screen.getByLabelText(/Duration/) as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText(/^Notes/) as HTMLTextAreaElement).value).toBe("");
    expect((screen.getByLabelText(/Next step date/) as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("combobox", { name: /Outcome/ }).textContent).toContain("Choose an outcome");
  });
  it("refuses to save without an outcome and writes nothing", async () => {
    render(<LogCallDialog t={{ leadId: "L1", leadName: "Asha Rao" }} trigger={<button>Log call</button>} />);
    fireEvent.click(screen.getByText("Log call"));
    fireEvent.click(screen.getByRole("button", { name: "Save call" }));
    expect((await screen.findByRole("alert")).textContent).toContain("outcome");
    expect(logCall).not.toHaveBeenCalled();
  });
  it("shows no 'Demo' wording and no WhatsApp template button to a real session", () => {
    render(<QuickActions />);
    expect(screen.queryByText(/WhatsApp template/)).toBeNull();
    expect(screen.queryByText(/Demo:/)).toBeNull();
    expect(screen.getByText("Log call")).toBeTruthy();
  });
  it("sample sessions keep the WhatsApp preview and are labelled", async () => {
    demo = true;
    render(<QuickActions />);
    expect(screen.getByText(/WhatsApp template/)).toBeTruthy();
    fireEvent.click(screen.getByText("Log call"));
    await waitFor(() => expect(screen.getByText(/Sample workspace: this is not saved/)).toBeTruthy());
  });
});
