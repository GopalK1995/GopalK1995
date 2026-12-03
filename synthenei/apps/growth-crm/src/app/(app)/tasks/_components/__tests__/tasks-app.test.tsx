// QA 3 Dec 2026: empty New task submit showed nothing, and a new task appeared only after a manual reload.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
const createTask = vi.fn();
vi.mock("../../actions", () => ({ createTask: (...a: unknown[]) => createTask(...a), completeTasks: vi.fn(), editTask: vi.fn(), reassignTask: vi.fn(), reopenTasks: vi.fn(), rescheduleTask: vi.fn(), restoreTaskDue: vi.fn(), snoozeTask: vi.fn() }));
vi.mock("@/components/shell/providers", async () => {
  const { vocabFor } = await import("@/lib/vertical");
  const v = vocabFor({ id: "t", vertical: "legal" } as never);
  return { useVocab: () => v, useSession: () => ({ role: "owner", support: false }) };
});
vi.mock("../shared", async (orig) => ({ ...(await orig<typeof import("../shared")>()), useTaskPerm: () => ({ edit: "yes", reassign: "yes" }) }));

import { TasksApp } from "../tasks-app";
import { vocabFor } from "@/lib/vertical";
import { ttAll } from "../../_lib/strings";

const t = ttAll(vocabFor({ id: "t", vertical: "legal" } as never));
const row = { id: "T1", title: "Ring Asha", kind: "call" as const, due: "2026-12-04T10:00:00.000Z", priority: "normal" as const, ownerId: "u", owner: "Me", version: 1, firstResponse: false, lead: null };
const ui = (rows: (typeof row)[]) => <TasksApp rows={rows} now="2026-12-03T10:00:00.000Z" weekOffset={0} holidays={[]} team={[{ id: "u", name: "Me" }]} leads={[]} defaultTab="list" emptyHint="Nothing" t={t} canAssignOthers selfId="u" />;
afterEach(cleanup);

describe("tasks screen", () => {
  it("shows a message on an empty submit and sends nothing", () => {
    render(ui([]));
    fireEvent.click(screen.getByRole("button", { name: t.newTask }));
    fireEvent.click(screen.getByRole("button", { name: t.createTask }));
    expect(screen.getByRole("alert")).toHaveTextContent(t.titleTooShort);
    expect(createTask).not.toHaveBeenCalled();
  });
  it("follows the rows a server refresh brings", () => {
    const view = render(ui([]));
    expect(screen.queryByText("Ring Asha")).toBeNull();
    view.rerender(ui([row]));
    expect(screen.getByText("Ring Asha")).toBeInTheDocument();
  });
});
