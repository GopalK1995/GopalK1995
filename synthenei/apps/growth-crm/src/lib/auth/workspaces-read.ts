// my_workspaces() for a real session. A failed read is never replaced by the demo fixture (that crashed the app layout with
// "Cannot read properties of undefined (reading 'tenantId')"): it is retried once, logged, and reported as either
// "signed out" (the database saw no valid user token) or "failed" (worth retrying).
import { loadMyWorkspaces, type ActiveOption, type RpcClient, type RpcFailure } from "../tenancy";

export type WorkspacesRead = { kind: "ok"; options: ActiveOption[] } | { kind: "signed_out" } | { kind: "failed" };

export class WorkspacesUnavailableError extends Error {
  constructor() { super("Could not read your workspaces. Please try again."); this.name = "WorkspacesUnavailableError"; }
}

/** 401, an expired or invalid JWT (PGRST30x) or the anon role being refused (42501): retrying cannot help. */
export const isSignedOut = (f: RpcFailure) => f.status === 401 || f.code === "42501" || /^PGRST30/.test(f.code ?? "");

export async function readMyWorkspaces(sb: RpcClient): Promise<WorkspacesRead> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    let failure: RpcFailure = { status: null, code: null, message: "no result" };
    const started = Date.now();
    try {
      const options = await loadMyWorkspaces(sb, (f) => { failure = f; });
      if (options) return { kind: "ok", options };
    } catch (e) { failure = { status: null, code: null, message: e instanceof Error ? e.message : "rpc threw" }; }
    console.error("[auth] my_workspaces failed", { attempt, ms: Date.now() - started, status: failure.status, code: failure.code, message: failure.message.slice(0, 200) });
    if (isSignedOut(failure)) return { kind: "signed_out" };
  }
  return { kind: "failed" };
}
