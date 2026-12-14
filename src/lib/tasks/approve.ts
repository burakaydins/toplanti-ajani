import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, meetings } from "@/db/schema";
import { isUuid } from "@/lib/meetings";
import { enqueue } from "@/lib/queue/boss";
import { executors } from "./executor";
import { DraftSchema, type Draft } from "./types";

export class InvalidDraft extends Error {
  override name = "InvalidDraft";
}
type Outcome = "ok" | "conflict" | "not_found";

export async function getOwnTask(userId: string, taskId: string) {
  if (!isUuid(taskId)) return null;
  const [row] = await db
    .select({ task: agentTasks })
    .from(agentTasks)
    .innerJoin(meetings, eq(agentTasks.meetingId, meetings.id))
    .where(and(eq(agentTasks.id, taskId), eq(meetings.userId, userId)));
  return row?.task ?? null;
}

/** Durumu yalnızca beklenen durumdaysa değiştirir; yarışan ikinci istek boş döner. */
async function move(
  taskId: string,
  from: ("pending_approval" | "approved" | "failed")[],
  values: Partial<typeof agentTasks.$inferInsert>,
) {
  const [row] = await db
    .update(agentTasks)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(agentTasks.id, taskId), inArray(agentTasks.status, from)))
    .returning();
  return row;
}

export async function approveTask(userId: string, taskId: string, draft: Draft): Promise<Outcome> {
  const task = await getOwnTask(userId, taskId);
  if (!task) return "not_found";
  const executor = executors[task.type];
  if (!executor) throw new InvalidDraft("Bu görev türü Faz 2'de desteklenecek");
  const parsed = DraftSchema.safeParse(draft);
  if (!parsed.success) throw new InvalidDraft(parsed.error.issues[0].message);
  if (parsed.data.kind !== executor.draftKind) throw new InvalidDraft("Taslak türü uyuşmuyor");

  const approved = await move(taskId, ["pending_approval", "failed"], {
    status: "approved",
    draft: parsed.data,
    error: null,
  });
  if (!approved) return "conflict";
  try {
    await enqueue("execute-task", { taskId });
  } catch (error) {
    await move(taskId, ["approved"], { status: "failed", error: "Kuyruğa alınamadı" });
    throw error;
  }
  return "ok";
}

export async function rejectTask(userId: string, taskId: string): Promise<Outcome> {
  if (!(await getOwnTask(userId, taskId))) return "not_found";
  return (await move(taskId, ["pending_approval", "failed"], { status: "rejected" }))
    ? "ok"
    : "conflict";
}

export async function runTask(taskId: string): Promise<void> {
  const task = await move(taskId, ["approved"], { status: "running" });
  if (!task) return;
  const finish = (values: Partial<typeof agentTasks.$inferInsert>) =>
    db
      .update(agentTasks)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(agentTasks.id, taskId));
  try {
    const executor = executors[task.type]!;
    const result = await executor.execute(task, DraftSchema.parse(task.draft));
    await finish({ status: "done", result });
  } catch (error) {
    await finish({ status: "failed", error: (error as Error).message });
  }
}
