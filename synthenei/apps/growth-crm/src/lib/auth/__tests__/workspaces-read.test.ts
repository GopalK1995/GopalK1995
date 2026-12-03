import { afterEach, describe, expect, it, vi } from "vitest";
import { readMyWorkspaces } from "../workspaces-read";

const row = { workspace_id: "w", workspace_name: "TEST", workspace_slug: "test", region_label: null, is_demo: false, tenant_id: "t", tenant_name: "T", tenant_slug: "t", branding: null, role: "owner" as const, via_support_session: false, support_session_expires_at: null };
const client = (...results: { data: unknown; error?: unknown; status?: number }[]) => ({ rpc: vi.fn(async () => results.shift()!) });
const quiet = () => vi.spyOn(console, "error").mockImplementation(() => {});

describe("readMyWorkspaces", () => {
  afterEach(() => vi.restoreAllMocks());
  it("retries a transient failure once and logs why", async () => {
    const log = quiet(), sb = client({ data: null, error: { message: "timeout" }, status: 504 }, { data: [row], status: 200 });
    expect((await readMyWorkspaces(sb)).kind).toBe("ok");
    expect(sb.rpc).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).toContain("timeout");
  });
  it("reports failed after two tries, never a substitute list", async () => {
    quiet();
    expect(await readMyWorkspaces(client({ data: null, error: { message: "x" }, status: 500 }, { data: null, error: { message: "x" }, status: 500 }))).toEqual({ kind: "failed" });
  });
  it("reports signed_out at once when the database saw no user (the live 401 of 3 Dec)", async () => {
    quiet();
    const sb = client({ data: null, error: { code: "42501", message: "permission denied for function my_workspaces" }, status: 401 });
    expect(await readMyWorkspaces(sb)).toEqual({ kind: "signed_out" });
    expect(sb.rpc).toHaveBeenCalledTimes(1);
  });
});
