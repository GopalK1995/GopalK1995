import { beforeEach, describe, expect, it, vi } from "vitest";

const client = { tag: "service" };
const logSpy = vi.fn(async () => undefined);
vi.mock("server-only", () => ({}));
vi.mock("../service", () => ({ serviceDb: () => client }));
vi.mock("@/lib/obs/log", () => ({ log: (...a: unknown[]) => (logSpy as (...x: unknown[]) => Promise<void>)(...a) }));

import { serviceAs, serviceForSystem } from "../service-access";

describe("service-role facade (AUD-130)", () => {
  beforeEach(() => logSpy.mockClear());
  it("returns the service client for a verified actor and records who and why", () => {
    expect(serviceAs({ uid: "u1", tenantId: "t1", workspaceId: "w1" }, "webhook-endpoints")).toBe(client);
    expect(logSpy).toHaveBeenCalledWith("info", "privileged_db.access", expect.objectContaining({ purpose: "webhook-endpoints", user_id: "u1", tenant_id: "t1", workspace_id: "w1" }));
  });
  it("refuses an actor with no ids", () => {
    expect(() => serviceAs({}, "admin-ops")).toThrow(/verified actor/);
    expect(() => serviceAs({ uid: null, tenantId: undefined }, "admin-ops")).toThrow();
    expect(logSpy).not.toHaveBeenCalled();
  });
  it("gives system callers (cron, health) a client with a system log line", () => {
    expect(serviceForSystem("cron-tick")).toBe(client);
    expect(logSpy).toHaveBeenCalledWith("info", "privileged_db.access", expect.objectContaining({ purpose: "cron-tick", principal_kind: "system" }));
  });
});
