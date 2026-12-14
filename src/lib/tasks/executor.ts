import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, meetings, type TaskType } from "@/db/schema";
import { calendarTask } from "./calendar";
import { documentTask } from "./document";
import { emailDraft } from "./email-draft";
import { researchTask } from "./research";
import { todoTask } from "./todo";
import type { TaskExecutor } from "./types";

export const executors: Partial<Record<TaskType, TaskExecutor>> = {
  email_draft: emailDraft,
  document: documentTask,
  research: researchTask,
  task_create: todoTask,
  calendar_event: calendarTask,
};

export async function prepareDrafts(meetingId: string): Promise<void> {
  const [meeting] = await db.select().from(meetings).where(eq(meetings.id, meetingId));
  if (!meeting) return;
  const pending = and(
    eq(agentTasks.meetingId, meetingId),
    eq(agentTasks.status, "pending_approval"),
    isNull(agentTasks.draft),
  );
  for (const task of await db.select().from(agentTasks).where(pending)) {
    const executor = executors[task.type];
    if (!executor) continue;
    try {
      const draft = await executor.prepare(task, meeting);
      await db
        .update(agentTasks)
        .set({ draft })
        .where(
          and(
            eq(agentTasks.id, task.id),
            eq(agentTasks.status, "pending_approval"),
            isNull(agentTasks.draft),
          ),
        );
    } catch (error) {
      console.error("taslak hazırlanamadı:", (error as Error).message);
    }
  }
}
