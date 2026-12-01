import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandTheme } from "../brand-theme";
import { HueNotice } from "../hue-notice";
import { brandScope } from "../scope";
import { TenantMonogram } from "../tenant-monogram";

describe("TenantMonogram", () => {
  it("inherits the page hue by default and scopes its own hue when given one", () => {
    const { container, rerender } = render(<TenantMonogram letter="K" />);
    expect(container.firstElementChild?.getAttribute("data-brand-scope")).toBeNull();
    rerender(<TenantMonogram letter="K" hue={300} size={28} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.hasAttribute("data-brand-scope")).toBe(true);
    expect(el.style.getPropertyValue("--brand-h")).toBe("300");
    expect(el.textContent).toBe("K");
  });
  it("a hue that collides with a status colour is resolved before it is scoped", () => {
    const { container } = render(<TenantMonogram letter="D" hue={27} />);
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue("--brand-h")).not.toBe("27");
  });
  it("shows the logo instead when there is one", () => {
    const { container } = render(<TenantMonogram letter="K" logoUrl="https://cdn.example/l.png" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("https://cdn.example/l.png");
  });
});

describe("BrandTheme, brandScope and HueNotice", () => {
  it("BrandTheme renders one style rule", () => {
    const { container } = render(<BrandTheme hue={200} extra="--font-ui:a;" />);
    expect(container.querySelector("style")?.textContent).toBe(":root{--brand-h:200;--font-ui:a;}");
  });
  it("brandScope sets the scope attribute and hue", () => {
    const p = brandScope(120);
    expect(p["data-brand-scope"]).toBe("");
    expect((p.style as Record<string, unknown>)["--brand-h"]).toBe(120);
  });
  it("HueNotice says nothing for a safe hue and warns for a colliding one", () => {
    const { container, rerender } = render(<HueNotice hue={300} />);
    expect(container.textContent).toBe("");
    rerender(<HueNotice hue={27} />);
    expect(screen.getByRole("status").textContent).toMatch(/danger/);
  });
});
