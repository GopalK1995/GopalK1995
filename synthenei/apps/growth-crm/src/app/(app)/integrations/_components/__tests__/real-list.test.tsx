import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { RealList } from "../real-list";
vi.mock("../actions", () => ({ requestConnectorAccess: vi.fn() }));
import { makeT } from "../../_lib/strings";
import type { ConnectorRowView } from "../../_lib/types";

const t = makeT("en");
const NOW = "2026-11-26T06:00:00.000Z";
const row = (o: Partial<ConnectorRowView>): ConnectorRowView => ({ id: "x", name: "X", category: "ads", chip: "available", blockKey: null, mode: null, connectionId: null, lastSyncAt: null, lastError: null, registered: true, ...o });

describe("integrations list", () => {
  it("has an obvious Instagram and Facebook entry with a plain description, status and Connect button", () => {
    render(<RealList rows={[row({ id: "meta-ads", name: "Meta Ads", chip: "available" }), row({ id: "gmail", name: "Gmail", category: "email" })]} now={NOW} t={t} />);
    const f = screen.getByTestId("meta-featured");
    expect(within(f).getByRole("heading", { name: "Instagram and Facebook" })).toBeInTheDocument();
    expect(f).toHaveTextContent(/followers, posts and reach/);
    expect(f).toHaveTextContent("Not connected");
    const btn = within(f).getByRole("link", { name: "Connect" });
    expect(btn).toHaveAttribute("href", "/integrations/meta-ads");
    expect(btn.className).toMatch(/h-11/);
    expect(screen.getByTestId("meta-need")).toHaveTextContent(/Start with Connect Facebook/);
  });

  it("an attention state asks to reconnect; a healthy one says connected and offers Manage", () => {
    const { rerender } = render(<RealList rows={[row({ id: "meta-ads", chip: "needs_attention", connectionId: "c1", lastSyncAt: "2026-11-26T05:00:00.000Z" })]} now={NOW} t={t} />);
    expect(screen.getByTestId("meta-need")).toHaveTextContent(/Reconnect/);
    rerender(<RealList rows={[row({ id: "meta-ads", chip: "connected", connectionId: "c1", lastSyncAt: "2026-11-26T05:00:00.000Z" })]} now={NOW} t={t} />);
    expect(within(screen.getByTestId("meta-featured")).getByRole("link", { name: "Manage" })).toBeInTheDocument();
    expect(screen.getByTestId("meta-need")).toHaveTextContent(/Connected/);
  });

  it("does not repeat Instagram and Facebook inside the list", () => {
    render(<RealList rows={[row({ id: "meta-ads" }), row({ id: "gmail", name: "Gmail" })]} now={NOW} t={t} />);
    expect(document.querySelectorAll('[data-connector="meta-ads"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-connector="gmail"]')).toHaveLength(1);
  });

  it("a never-connected or disconnected connector is never called stale", () => {
    render(<RealList rows={[row({ id: "calendly", name: "Calendly", chip: "available", connectionId: "c9", lastSyncAt: "2026-10-10T00:00:00.000Z" }), row({ id: "hubspot", name: "HubSpot", chip: "disconnected", connectionId: "c8", lastSyncAt: "2026-10-01T00:00:00.000Z" })]} now={NOW} t={t} />);
    expect(screen.queryByText(/Stale/)).toBeNull();
  });

  it("a connected connector with an old sync is stale and still reads Connected", () => {
    render(<RealList rows={[row({ id: "ga4", name: "GA4", chip: "connected", connectionId: "c7", lastSyncAt: "2026-10-10T00:00:00.000Z" })]} now={NOW} t={t} />);
    const li = document.querySelector('[data-connector="ga4"]') as HTMLElement;
    expect(within(li).getByText("Connected")).toBeInTheDocument();
    expect(within(li).getByText(/Stale/)).toBeInTheDocument();
    expect(within(li).queryByText("Not connected")).toBeNull();
  });

  it("every row shows exactly one of the three status words and one action", () => {
    const rows = [row({ id: "a", name: "A", chip: "connected", connectionId: "1" }), row({ id: "b", name: "B", chip: "needs_attention", connectionId: "2" }), row({ id: "c", name: "C", chip: "available" }), row({ id: "d", name: "D", chip: "not_available", registered: false })];
    render(<RealList rows={rows} now={NOW} t={t} />);
    for (const li of Array.from(document.querySelectorAll("li[data-connector]")) as HTMLElement[]) {
      const words = ["Connected", "Needs attention", "Not connected"].filter((w) => within(li).queryByText(w));
      expect(words, li.dataset.connector).toHaveLength(1);
      expect(within(li).getAllByRole(li.dataset.action === "request" ? "button" : "link")).toHaveLength(1);
    }
    expect(document.querySelector('[data-connector="b"]')).toHaveAttribute("data-action", "reconnect");
    expect(document.querySelector('[data-connector="c"]')).toHaveAttribute("data-action", "connect");
    expect(document.querySelector('[data-connector="d"]')).toHaveAttribute("data-action", "request");
  });

  it("never says Coming soon: an unbuilt connector is Not connected with Request access", () => {
    render(<RealList rows={[row({ id: "swiggy", name: "Swiggy", category: "dining", chip: "not_available", registered: false, blockKey: "not_shipped" })]} now={NOW} t={t} />);
    expect(document.body.textContent).not.toMatch(/coming soon/i);
    const li = document.querySelector('[data-connector="swiggy"]') as HTMLElement;
    expect(within(li).getByText("Not connected")).toBeInTheDocument();
    expect(within(li).getByRole("button", { name: "Request access Swiggy" })).toBeInTheDocument();
  });

  it("finds a connector by name, filters by status and category, and the summary strip counts them", () => {
    const rows = [row({ id: "gmail", name: "Gmail", category: "email", chip: "connected", connectionId: "1" }), row({ id: "ga4", name: "GA4", category: "analytics" }), row({ id: "resend", name: "Resend", category: "email" })];
    render(<RealList rows={rows} now={NOW} t={t} />);
    const strip = screen.getByTestId("summary-strip");
    expect(within(strip).getByRole("button", { name: "Show Connected" })).toHaveTextContent("1");
    expect(within(strip).getByRole("button", { name: "Show Not connected" })).toHaveTextContent("2");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search connectors" }), { target: { value: "res" } });
    expect(document.querySelectorAll("li[data-connector]")).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search connectors" }), { target: { value: "" } });
    fireEvent.click(within(strip).getByRole("button", { name: "Show Not connected" }));
    expect(document.querySelectorAll("li[data-connector]")).toHaveLength(2);
    fireEvent.change(screen.getByRole("combobox", { name: "Category" }), { target: { value: "email" } });
    expect(document.querySelectorAll("li[data-connector]")).toHaveLength(1);
  });

  it("row action targets are 44 px on a phone and named after the connector", () => {
    render(<RealList rows={[row({ id: "gmail", name: "Gmail", category: "email" })]} now={NOW} t={t} />);
    const open = screen.getByRole("link", { name: "Connect Gmail" });
    expect(open).toHaveAttribute("href", "/integrations/gmail");
    expect(open.className).toMatch(/h-11/);
  });
});
