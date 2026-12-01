import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn(async () => ({}));
const update = vi.fn(async () => ({}));
const get = vi.fn(async () => ({ id: "L1", ownerId: "U1" }));
const assertCan = vi.fn(async () => undefined);
let ctx: Record<string, unknown>;
vi.mock("@/lib/data/context", () => ({ pageCtx: async () => ctx }));
vi.mock("@/lib/authz/load", () => ({ assertCan: (...a: unknown[]) => (assertCan as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/lib/db/repo/leads", () => ({ leadsRepo: { get: () => get(), update: () => update() } }));
vi.mock("@/lib/db/repo/activities", () => ({ activitiesRepo: { create: (...a: unknown[]) => (create as (...x: unknown[]) => unknown)(...a) } }));
import { logContactOpened } from "../../contact-actions";

const real = (role: string) => ({ role, support: null, session: { demo: false, uid: "U1" }, active: { ws: { uuid: "W1" , id: "w1" } }, ds: {} });

describe("logContactOpened", () => {
  beforeEach(() => { create.mockClear(); update.mockClear(); assertCan.mockClear(); });
  it("writes an honest started/opened activity: no outcome, duration or direction, and never touches the lead (SLA clock)", async () => {
    ctx = real("sales_rep");
    const r = await logContactOpened("L1", "call");
    expect(r.ok).toBe(true);
    const [ws, row] = create.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(ws).toBe("W1");
    expect(row).toMatchObject({ kind: "call", leadId: "L1", ownerId: "U1", source: "manual" });
    expect(String(row.subject)).toMatch(/started/i);
    expect(row).not.toHaveProperty("outcome"); expect(row).not.toHaveProperty("durationMins"); expect(row).not.toHaveProperty("direction");
    expect(update).not.toHaveBeenCalled();
    await logContactOpened("L1", "whatsapp");
    expect((create.mock.calls[1] as unknown as [string, Record<string, unknown>])[1]).toMatchObject({ kind: "whatsapp" });
  });
  it("viewers cannot log, and unknown channels are rejected", async () => {
    ctx = real("viewer");
    expect(await logContactOpened("L1", "call")).toMatchObject({ ok: false, code: "denied" });
    expect(await logContactOpened("L1", "sms" as never)).toMatchObject({ ok: false, code: "invalid" });
    expect(create).not.toHaveBeenCalled();
  });
  it("demo sessions save nothing", async () => {
    ctx = { ...real("owner"), session: { demo: true, uid: "U1" }, ds: { lead: async () => ({ id: "L1", ownerId: "U1" }) } };
    const r = await logContactOpened("L1", "call");
    expect(r.ok).toBe(true); expect(create).not.toHaveBeenCalled();
  });
});
