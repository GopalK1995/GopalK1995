import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormField } from "../form-field";
import { FieldInput } from "../field-input";
import { FieldValue } from "../field-value";
import { stdFieldDef } from "../form-field";
import { formatMoney, currencyPrefix } from "@/lib/metadata/format";
import { money } from "@/lib/format";

const formData = (c: HTMLElement) => new FormData(c.querySelector("form") as HTMLFormElement);

describe("FormField (hand-built dialogs reuse FieldInput)", () => {
  it("submits under its name and tidies a typed Indian mobile to +91 98765 43210 on blur", async () => {
    const { container } = render(<form><FormField name="phone" type="phone" label="Phone" /></form>);
    const input = screen.getByLabelText("Phone");
    await userEvent.type(input, "98765 43210");
    await userEvent.tab();
    expect((input as HTMLInputElement).value).toBe("+91 98765 43210");
    expect(formData(container).get("phone")).toBe("+91 98765 43210");
  });
  it("leaves an invalid Indian mobile as typed so the server can reject it, and shows the server error", async () => {
    const { container } = render(<form><FormField name="phone" type="phone" label="Phone" error="Enter a 10 digit Indian mobile number" /></form>);
    const input = screen.getByLabelText("Phone");
    await userEvent.type(input, "12345");
    await userEvent.tab();
    expect((input as HTMLInputElement).value).toBe("12345");
    expect(formData(container).get("phone")).toBe("12345");
    expect(screen.getByRole("alert")).toHaveTextContent("10 digit Indian mobile");
  });
  it("keeps the default value and the email type", () => {
    render(<form><FormField name="email" type="email" label="Email" defaultValue="a@b.co" /></form>);
    const input = screen.getByLabelText("Email") as HTMLInputElement;
    expect(input.value).toBe("a@b.co");
    expect(input.type).toBe("email");
  });
});

describe("money: rupee sign for INR, currency code for anything else", () => {
  it("formats", () => {
    expect(formatMoney(150000)).toBe("₹1,50,000");
    expect(formatMoney(1200, "USD")).toBe("USD 1,200");
    expect(formatMoney(1200.5, "usd")).toBe("USD 1,200.50");
    expect(currencyPrefix()).toBe("₹");
    expect(currencyPrefix("AED")).toBe("AED");
    expect(money(1234567)).toBe("₹12,34,567");
    expect(money(-1200, "USD")).toBe("-USD 1,200");
    expect(money(null, "USD")).toBe("No data");
  });
  it("FieldInput shows the code as the prefix and in the accessible name for a non-INR field", () => {
    render(<FieldInput def={stdFieldDef("fee", "Fee", "money", { currency: "USD" })} value="" onChange={() => {}} />);
    expect(screen.getByLabelText("Fee")).toBeTruthy();
    expect(screen.getByText("USD")).toBeTruthy();
    expect(screen.queryByText("₹")).toBeNull();
  });
  it("FieldValue shows +91 numbers formatted and non-INR amounts with their code", () => {
    const { container } = render(<><FieldValue def={{ type: "phone" }} value="9876543210" /><FieldValue def={{ type: "money", currency: "USD" }} value={1200} /></>);
    expect(container).toHaveTextContent("+91 98765 43210");
    expect(container).toHaveTextContent("USD 1,200");
  });
});
