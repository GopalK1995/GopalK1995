import { describe, expect, it, vi } from "vitest";
import { scrub, scrubString, scrubUrl, sentryBeforeSend } from "../scrub";
import { installConsoleScrub, scrubArg } from "../console-scrub";
import { sentryOptions } from "../sentry-init";

describe("scrubString (AUD-085)", () => {
  it("keeps dates and date ranges (INTG-023) but still removes phone numbers", () => {
    expect(scrubString("2026-11-19..2026-11-25")).toBe("2026-11-19..2026-11-25");
    expect(scrubString("window 19/11/2026 - 25/11/2026 ok")).toBe("window 19/11/2026 - 25/11/2026 ok");
    expect(scrubString("at 2026-11-19 10:30")).toBe("at 2026-11-19 10:30");
    expect(scrubString("call +91 98765 43210 now")).toBe("call [phone] now");
    expect(scrubString("call 98765-43210")).toBe("call [phone]");
  });
  it("keeps UUIDs whole", () => {
    const id = "12345678-1234-1234-1234-123456789012";
    expect(scrubString(`request ${id} failed`)).toBe(`request ${id} failed`);
  });
  it("redacts emails, secret query params and bearer tokens in free text", () => {
    expect(scrubString("a.b@x.com")).toBe("[email]");
    expect(scrubString("POST /hook?k=s3cr3tvalue&x=1")).toBe("POST /hook?k=[redacted]&x=1");
    expect(scrubString("Authorization: Bearer abcdef123456.xyz")).toBe("Authorization: Bearer [redacted]");
  });
});

describe("scrubUrl", () => {
  it("drops query strings and fragments and hides token path segments", () => {
    expect(scrubUrl("https://app.example.com/api/hook?k=SECRET#x")).toBe("https://app.example.com/api/hook");
    expect(scrubUrl("/unsubscribe/abc123def456")).toBe("/unsubscribe/:token");
    expect(scrubUrl("/leads/12345678-1234-1234-1234-123456789012")).toBe("/leads/12345678-1234-1234-1234-123456789012");
    expect(scrubUrl("/x/" + "a".repeat(40))).toBe("/x/:token");
  });
});

describe("sentryBeforeSend", () => {
  it("strips query strings from request, transaction and breadcrumb URLs", () => {
    const ev = sentryBeforeSend({
      request: { url: "https://h.test/api/webhooks/mailchimp?k=SECRETKEY", query_string: "k=SECRETKEY", headers: { a: "b" } },
      transaction: "GET /unsubscribe/abcdef123456?x=1",
      breadcrumbs: [{ category: "fetch", data: { url: "https://v.test/x?code=ZZZ", status: 200 } }],
      extra: { range: "2026-11-19..2026-11-25" },
    });
    const s = JSON.stringify(ev);
    expect(s).not.toMatch(/SECRETKEY|code=ZZZ|abcdef123456/);
    expect(ev.request).toEqual({ url: "https://h.test/api/webhooks/mailchimp" });
    expect(ev.extra).toEqual({ range: "2026-11-19..2026-11-25" });
  });
  it("is wired for events and transactions, and stays off without a DSN", () => {
    const o = sentryOptions(undefined);
    expect(o.enabled).toBe(false);
    expect(o.beforeSend).toBe(sentryBeforeSend);
    expect(o.beforeSendTransaction).toBe(sentryBeforeSend);
    expect(o.sendDefaultPii).toBe(false);
  });
  it("redacts secret-named keys inside nested values", () => {
    expect(scrub({ a: { token: "t", note: "x@y.io" } })).toEqual({ a: { token: "[redacted]", note: "[email]" } });
  });
});

describe("console scrubber", () => {
  it("scrubs strings, errors and objects before they reach the original console", () => {
    expect(scrubArg(new Error("no row for a@b.co at +91 98765 43210"))).toMatch(/^Error: no row for \[email\] at \[phone\]/);
    expect(scrubArg({ email: "a@b.co", note: "call 98765 43210" })).toEqual({ email: "[redacted]", note: "call [phone]" });
    expect(scrubArg(42)).toBe(42);
  });
  it("wraps a console once", () => {
    const spy = vi.fn();
    const fake = { log: spy, info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as Console;
    expect(installConsoleScrub(fake)).toBe(true);
    expect(installConsoleScrub(fake)).toBe(false);
    fake.log("sync failed for q@z.io", { phone: "9876543210", range: "2026-11-19..2026-11-25" });
    expect(spy).toHaveBeenCalledWith("sync failed for [email]", { phone: "[redacted]", range: "2026-11-19..2026-11-25" });
  });
});
