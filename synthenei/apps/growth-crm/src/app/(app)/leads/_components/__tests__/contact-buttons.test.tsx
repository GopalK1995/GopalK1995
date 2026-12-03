import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
const log = vi.fn(async () => ({ ok: true as const, message: "ok" }));
vi.mock("../../contact-actions", () => ({ logContactOpened: (...a: unknown[]) => (log as (...x: unknown[]) => unknown)(...a) }));
import { ContactButtons } from "../contact-buttons";

afterEach(() => { cleanup(); log.mockClear(); refresh.mockClear(); });

describe("ContactButtons", () => {
  it("renders tel and wa.me links with accessible names and a 44px target", () => {
    render(<ContactButtons leadId="L1" name="Asha Rao" phone="98765 43210" canLog />);
    const call = screen.getByRole("link", { name: "Call Asha Rao" });
    const wa = screen.getByRole("link", { name: /WhatsApp Asha Rao/ });
    expect(call.getAttribute("href")).toBe("tel:+919876543210");
    expect(wa.getAttribute("href")).toBe("https://wa.me/919876543210");
    expect(wa.getAttribute("rel")).toContain("noopener");
    expect(call.className).toContain("min-h-11");
  });
  it("renders nothing when there is no usable number", () => {
    const { container } = render(<ContactButtons leadId="L1" name="A" phone={null} canLog />);
    expect(container.firstChild).toBeNull();
    cleanup();
    expect(render(<ContactButtons leadId="L1" name="A" phone="nope" canLog />).container.firstChild).toBeNull();
  });
  it("logs a started/opened activity once per click burst, and not when the role cannot log", () => {
    render(<ContactButtons leadId="L1" name="Asha" phone="9876543210" canLog />);
    const call = screen.getByRole("link", { name: "Call Asha" });
    fireEvent.click(call); fireEvent.click(call);
    fireEvent.click(screen.getByRole("link", { name: /WhatsApp Asha/ }));
    expect(log.mock.calls).toEqual([["L1", "call"], ["L1", "whatsapp"]]);
    cleanup(); log.mockClear();
    render(<ContactButtons leadId="L1" name="Asha" phone="9876543210" canLog={false} />);
    fireEvent.click(screen.getByRole("link", { name: "Call Asha" }));
    expect(log).not.toHaveBeenCalled();
  });
});
