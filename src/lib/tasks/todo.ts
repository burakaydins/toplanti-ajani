import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, meetings } from "@/db/schema";
import { getOwnTask } from "./approve";
import type { Draft, Result, TaskExecutor } from "./types";

/** Toplantıdaki görev kaydı. Uygulama içi listeye yazar; dışarıya bir şey gitmez. */
export const todoTask: TaskExecutor = {
  type: "task_create",
  draftKind: "todo",
  async prepare(task) {
    const due = (task.params as { dueDate?: string | null } | null)?.dueDate ?? "";
    return {
      kind: "todo",
      title: task.title,
      notes: task.instruction,
      due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    };
  },
  async execute(_task, draft) {
    if (draft.kind !== "todo") throw new Error("Taslak türü uyuşmuyor");
    return { kind: "todo", completedAt: null };
  },
};

export async function listTodos(userId: string) {
  const rows = await db
    .select({ task: agentTasks, meetingTitle: meetings.title })
    .from(agentTasks)
    .innerJoin(meetings, eq(agentTasks.meetingId, meetings.id))
    .where(
      and(
        eq(meetings.userId, userId),
        eq(agentTasks.type, "task_create"),
        eq(agentTasks.status, "done"),
      ),
    )
    .orderBy(desc(agentTasks.createdAt));
  return rows.map(({ task, meetingTitle }) => {
    const draft = task.draft as Extract<Draft, { kind: "todo" }>;
    const result = task.result as Extract<Result, { kind: "todo" }>;
    return {
      id: task.id,
      title: draft.title,
      notes: draft.notes,
      due: draft.due,
      completed: Boolean(result.completedAt),
      meetingId: task.meetingId,
      meetingTitle,
    };
  });
}

export async function setTodoDone(userId: string, taskId: string, done: boolean) {
  const task = await getOwnTask(userId, taskId);
  if (task?.type !== "task_create" || task.status !== "done") return false;
  await db
    .update(agentTasks)
    .set({ result: { kind: "todo", completedAt: done ? new Date().toISOString() : null } })
    .where(eq(agentTasks.id, taskId));
  return true;
}
