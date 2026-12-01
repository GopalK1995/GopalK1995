import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

const push = vi.fn();
let qs = "";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/leads", useSearchParams: () => new URLSearchParams(qs) }));
vi.mock("../../actions", () => ({ assignLeads: vi.fn(), exportLeads: vi.fn() }));
vi.mock("../../contact-actions", () => ({ logContactOpened: vi.fn(async () => ({ ok: true, message: "ok" })) }));
vi.mock("../perm", () => ({ usePerm: () => "yes" }));
vi.mock("@/components/ui/gate", () => ({ Gate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/shell/providers", () => ({ useVocab: () => ({ ls: { colLead: "Lead", colFirm: "Firm", tableAria: "Leads table" } }) }));
vi.mock("@/components/ui/domain", () => ({ ChannelMark: () => <span>ch</span>, LeadStageBadge: ({ stage }: { stage: string }) => <span>{stage}</span> }));
import { LeadsTable, type LeadRow } from "../leads-table";

const row = (id: string, name: string, phone: string | null): LeadRow => ({
  id, name, title: "Buyer", firm: "Acme", firmId: "A1", district: "Chennai", city: "Chennai", channel: "whatsapp" as LeadRow["channel"], campaign: null, utm: "",
  stage: "new" as LeadRow["stage"], score: 70, factors: [], owner: "Asha Rao", ownerId: "u1", lastTouch: "2d ago", next: null, nextOverdue: false, sla: false,
  consent: { wa: true, email: false }, phone,
});
const perms = { assign: true, exportCsv: true, importCsv: true, work: true };
const mount = (sort: { key: "score" | "touch" | "name" | "created"; dir: "asc" | "desc" }, masked = false) =>
  render(<LeadsTable rows={[row("L1", "Meena", masked ? null : "98765 43210"), row("L2", "Ravi", null)]} owners={[]} perms={perms} masked={masked} sort={sort} allIds={["L1", "L2"]} empty={{ t: "None", h: "" }} />);

afterEach(() => { cleanup(); push.mockClear(); qs = ""; });

describe("LeadsTable on DataGrid", () => {
  it("exposes aria-sort for the active column and links that flip direction", () => {
    mount({ key: "score", dir: "desc" });
    const score = screen.getByRole("columnheader", { name: /Score/ });
    expect(score.getAttribute("aria-sort")).toBe("descending");
    expect(within(score).getByRole("link").getAttribute("href")).toContain("dir=asc");
    expect(screen.getByRole("columnheader", { name: /Last touch/ }).getAttribute("aria-sort")).toBe("none");
  });
  it("a column that is not active starts at its own default direction", () => {
    mount({ key: "score", dir: "asc" });
    expect(within(screen.getByRole("columnheader", { name: /Last touch/ })).getByRole("link").getAttribute("href")).toContain("sort=touch&dir=asc");
    expect(within(screen.getByRole("columnheader", { name: "Lead" })).getByRole("link").getAttribute("href")).toContain("sort=name&dir=asc");
  });
  it("sorting by name reports the Lead column", () => {
    mount({ key: "name", dir: "desc" });
    expect(screen.getByRole("columnheader", { name: "Lead" }).getAttribute("aria-sort")).toBe("descending");
  });
  it("keeps the call and WhatsApp icons, with the full number reachable for reps", () => {
    mount({ key: "created", dir: "desc" });
    expect(screen.getByRole("link", { name: "Call Meena" }).getAttribute("href")).toBe("tel:+919876543210");
    expect(screen.queryByRole("link", { name: "Call Ravi" })).toBeNull();
  });
  it("shows no call buttons for masked roles", () => {
    mount({ key: "created", dir: "desc" }, true);
    expect(screen.queryByRole("link", { name: /Call/ })).toBeNull();
  });
  it("row menu opens the lead and the keyboard Enter activates the row", () => {
    mount({ key: "created", dir: "desc" });
    const r = screen.getByRole("row", { name: /Meena/ });
    r.focus(); fireEvent.keyDown(r, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/leads/L1");
    expect(screen.getByRole("button", { name: "Actions for Meena" })).toBeTruthy();
  });
});
