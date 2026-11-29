import { describe, expect, it } from "vitest";
import { ADMIN_ABSOLUTE_MS, ADMIN_IDLE_MS, adminSessionState, stampAdminSession } from "../admin-session";
import { adminSidState, isNotDeployed, registerAdminSession } from "../admin-session-store";
import { buildLiveSession, reSign } from "../session";

const now = 1_000_000_000_000;
describe("adminSessionState (AUD-070)", () => {
  it("ok inside both limits", () => expect(adminSessionState({ iat: now - 60e3, aiat: now - 3600e3 }, now)).toBe("ok"));
  it("idle after 30 minutes without use", () => expect(adminSessionState({ iat: now - ADMIN_IDLE_MS - 1, aiat: now - 3600e3 }, now)).toBe("idle"));
  it("expired at the absolute lifetime even when used a second ago", () => expect(adminSessionState({ iat: now - 1000, aiat: now - ADMIN_ABSOLUTE_MS - 1 }, now)).toBe("expired"));
  it("a cookie with no sign-in time is expired", () => expect(adminSessionState({ iat: now }, now)).toBe("expired"));
  it("a sign-in time in the future is expired", () => expect(adminSessionState({ iat: now, aiat: now + 3600e3 }, now)).toBe("expired"));
});

describe("stamp and re-sign", () => {
  const base = buildLiveSession({ uid: "u", email: "a@b.co", platformAdmin: true, memberships: [], now });
  it("stamps admins with aiat and a session id, leaves others alone", () => {
    const s = stampAdminSession(base, now);
    expect(s.aiat).toBe(now); expect(s.sid).toMatch(/^[0-9a-f-]{36}$/);
    expect(stampAdminSession({ ...base, platformAdmin: false }, now).sid).toBeUndefined();
  });
  it("re-signing keeps the original sign-in time and session id", () => {
    const s = stampAdminSession(base, now);
    const r = reSign(s, { platformAdmin: true, memberships: [] }, now + 5000);
    expect(r.aiat).toBe(now); expect(r.sid).toBe(s.sid); expect(r.iat).toBe(now + 5000);
  });
});

const rpc = (res: { data?: unknown; error?: { code?: string } | null }) => ({ rpc: async () => ({ data: res.data ?? null, error: res.error ?? null }) });
describe("admin session store", () => {
  it("active / revoked / unavailable", async () => {
    expect(await adminSidState(rpc({ data: "active" }), "s")).toBe("active");
    expect(await adminSidState(rpc({ data: "revoked" }), "s")).toBe("revoked");
    expect(await adminSidState(rpc({ error: { code: "PGRST202" } }), "s")).toBe("unavailable");
    expect(await adminSidState(rpc({ error: { code: "XX000" } }), "s")).toBe("revoked");
    expect(await adminSidState(rpc({ data: "active" }), undefined)).toBe("revoked");
  });
  it("registration tolerates a missing migration but not other failures", async () => {
    expect(await registerAdminSession(rpc({}), "s")).toBe(true);
    expect(await registerAdminSession(rpc({ error: { code: "42883" } }), "s")).toBe(true);
    expect(await registerAdminSession(rpc({ error: { code: "42501" } }), "s")).toBe(false);
    expect(isNotDeployed(null)).toBe(false);
  });
});
