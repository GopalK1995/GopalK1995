// Service-role wiring for the Gmail connector (scheduled jobs). Server only.
import "server-only";
import { serviceDb } from "@/lib/db/service";
import { enqueue } from "@/lib/jobs/registry";
import { CONNECTOR_KIND, type SyncJobPayload } from "../../core/jobs";
import { consoleLogger, vendorEnv } from "../../core/runtime";
import { STREAM_THREADS } from "./constants";
import type { GmailRuntime } from "./connector";
import { supabaseGmailStore } from "./store-supabase";

export async function gmailRuntimeFromService(): Promise<GmailRuntime> {
  return {
    env: vendorEnv(), deps: { store: supabaseGmailStore(serviceDb()), log: consoleLogger("gmail"), now: () => new Date() },
    requestSync: async (conn) => { await enqueue("connector_sync", CONNECTOR_KIND.sync, { connection_id: conn.id, stream: STREAM_THREADS, trigger: "poll" } satisfies SyncJobPayload, { tenantId: conn.tenantId }); },
  };
}
