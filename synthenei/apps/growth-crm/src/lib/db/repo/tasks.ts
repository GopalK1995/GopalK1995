import { dbForRequest } from "../client";
import { throwIfError } from "../errors";
import { from } from "../query";
import { makeRepo, type DbProvider } from "./base";
import type { TaskInput, TaskRow } from "./types";

export function createTasksRepo(getDb: DbProvider = dbForRequest) {
  const r = makeRepo<TaskRow, TaskInput>({ table: "tasks" }, getDb);
  return {
    list: r.list,
    get: r.get,
    create: r.create,
    update: r.updateV,
    /** Mark tasks done. Idempotent: already completed tasks are left alone. */
    async complete(ws: string, ids: string[]): Promise<void> {
      if (ids.length === 0) return;
      const db = await getDb();
      const { error } = await from(db, "tasks")
        .update({ status: "done", completed_at: new Date().toISOString() })
        .eq("workspace_id", ws).in("id", ids).is("completed_at", null);
      throwIfError(error);
    },
    /** Undo of `complete`: put done tasks back to open. Returns the fresh version of each reopened row (a trigger may bump it). */
    async reopen(ws: string, ids: string[]): Promise<{ id: string; version: number }[]> {
      if (ids.length === 0) return [];
      const db = await getDb();
      const { data, error } = await from(db, "tasks")
        .update({ status: "open", completed_at: null })
        .eq("workspace_id", ws).in("id", ids).eq("status", "done").select("id, version");
      throwIfError(error);
      return (data ?? []) as unknown as { id: string; version: number }[];
    },
  };
}

export const tasksRepo = createTasksRepo();
