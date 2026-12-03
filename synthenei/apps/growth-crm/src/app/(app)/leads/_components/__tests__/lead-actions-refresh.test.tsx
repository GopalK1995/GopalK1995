// QA 3 Dec 2026: a logged call did not appear on the timeline until a manual reload, so people logged it again.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
const logEmail = vi.fn(async () => ({ ok: true as const, message: "Email logged", data: { version: 5 } }));
vi.mock("../../actions", () => ({ logEmail: () => logEmail(), logCall: vi.fn(), changeStatus: vi.fn(), assignLeads: vi.fn(), scheduleDemo: vi.fn(), sendWhatsApp: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn(), toastResult: vi.fn() }));
vi.mock("@/components/ui/gate", () => ({ Gate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("../perm", () => ({ usePerm: () => "no" }));
vi.mock("@/components/shell/providers", async () => {
  const { vocabFor } = await import("@/lib/vertical");
  const v = vocabFor({ id: "t", vertical: "legal" } as never);
  return { useVocab: () => v, useSession: () => ({ demo: false, tenant: { name: "Acme" } }) };
});

import { LeadActions } from "../../[id]/_components/lead-actions";

afterEach(() => { cleanup(); refresh.mockClear(); });

describe("lead page actions", () => {
  it("refreshes the page after something was logged", async () => {
    render(<LeadActions lead={{ id: "L1", name: "Asha Rao", firm: "Rao & Co", email: "a@b.in", consentWa: false, ownerId: "u", today: "2026-12-03", tomorrow: "2026-12-04", version: 3 }} owners={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Email" }));
    fireEvent.click(screen.getByRole("button", { name: "I sent it: log it" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.queryByText(/Someone else changed/)).toBeNull();
  });
});
