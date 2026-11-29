import { describe, expect, it } from "vitest";
import { authRedirectBase, originAllowed } from "../origin";

const base = { host: "crm.example.com", forwardedHost: null, appBaseUrl: "https://crm.example.com" };

describe("originAllowed (AUD-070)", () => {
  it("lets safe methods through without Origin", () => {
    expect(originAllowed({ ...base, method: "GET", origin: null })).toBe(true);
    expect(originAllowed({ ...base, method: "HEAD", origin: null })).toBe(true);
  });
  it("rejects an Origin-less state-changing request", () => {
    for (const m of ["POST", "PUT", "PATCH", "DELETE"]) expect(originAllowed({ ...base, method: m, origin: null })).toBe(false);
  });
  it("accepts a same-host Origin", () => {
    expect(originAllowed({ ...base, method: "POST", origin: "https://crm.example.com" })).toBe(true);
  });
  it("accepts the forwarded host and APP_BASE_URL host", () => {
    expect(originAllowed({ method: "POST", origin: "https://app.example.org", host: "internal:3000", forwardedHost: "app.example.org" })).toBe(true);
    expect(originAllowed({ method: "POST", origin: "https://crm.example.com", host: "internal:3000", appBaseUrl: "https://crm.example.com/x" })).toBe(true);
  });
  it.each(["https://evil.com", "null", "not a url", "https://crm.example.com.evil.com", "https://evilcrm.example.com"])("rejects %s", (o) => {
    expect(originAllowed({ ...base, method: "POST", origin: o })).toBe(false);
  });
});

describe("authRedirectBase (AUD-070)", () => {
  it("uses APP_BASE_URL and drops any path", () => {
    expect(authRedirectBase({ APP_BASE_URL: "https://crm.example.com/some/path/" }, "evil.com")).toBe("https://crm.example.com");
  });
  it("ignores request headers in production", () => {
    expect(authRedirectBase({ NODE_ENV: "production" }, "evil.com")).toBeNull();
    expect(authRedirectBase({ NODE_ENV: "production" }, "localhost:3000")).toBeNull();
  });
  it("refuses a non-https base except localhost", () => {
    expect(authRedirectBase({ APP_BASE_URL: "http://crm.example.com" })).toBeNull();
    expect(authRedirectBase({ APP_BASE_URL: "http://localhost:3000" })).toBe("http://localhost:3000");
    expect(authRedirectBase({ APP_BASE_URL: "javascript:alert(1)" })).toBeNull();
  });
  it("allows localhost request host only outside production", () => {
    expect(authRedirectBase({ NODE_ENV: "development" }, "localhost:3000")).toBe("http://localhost:3000");
    expect(authRedirectBase({ NODE_ENV: "development" }, "evil.com")).toBeNull();
  });
});
