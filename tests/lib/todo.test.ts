import { beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks } from "@/db/schema";
import { approveTask, runTask } from "@/lib/tasks/approve";
import { prepareDrafts } from "@/lib/tasks/executor";
import { listTodos, setTodoDone } from "@/lib/tasks/todos";
import { makeMeeting, resetDb } from "../helpers/db";

vi.mock("@/lib/queue/boss", () => ({ enqueue: vi.fn() }));

let userId: string;
let meetingId: string;
let taskId: string;
const task = async () => (await db.select().from(agentTasks).where(eq(agentTasks.id, taskId)))[0];

beforeEach(async () => {
  await resetDb();
  const made = await makeMeeting();
  userId = made.user.id;
  meetingId = made.meeting.id;
  const [row] = await db
    .insert(agentTasks)
    .values({
      meetingId,
      type: "task_create",
      title: "Raporu hazırla",
      instruction: "Cumaya kadar raporu hazırla.",
      params: { recipients: [], dueDate: "2026-12-18" },
    })
    .returning();
  taskId = row.id;
});

test("taslak modele sorulmadan görevden hazırlanır", async () => {
  await prepareDrafts(meetingId);
  expect((await task()).draft).toEqual({
    kind: "todo",
    title: "Raporu hazırla",
    notes: "Cumaya kadar raporu hazırla.",
    due: "2026-12-18",
  });
});

test("tarih olmayan son tarih boş bırakılır", async () => {
  await db.update(agentTasks).set({ params: { recipients: [], dueDate: "cuma" } });
  await prepareDrafts(meetingId);
  expect((await task()).draft).toMatchObject({ due: null });
});

test("onaylanmadan listede görünmez; onaylanınca görünür ve işaretlenebilir", async () => {
  await prepareDrafts(meetingId);
  expect(await listTodos(userId)).toEqual([]);

  await approveTask(userId, taskId, (await task()).draft as never);
  await runTask(taskId);
  expect(await listTodos(userId)).toMatchObject([
    { id: taskId, title: "Raporu hazırla", due: "2026-12-18", completed: false, meetingId },
  ]);

  expect(await setTodoDone(userId, taskId, true)).toBe(true);
  expect((await listTodos(userId))[0].completed).toBe(true);
  expect(await setTodoDone(userId, taskId, false)).toBe(true);
  expect((await listTodos(userId))[0].completed).toBe(false);
});

test("başkası göremez ve işaretleyemez", async () => {
  await prepareDrafts(meetingId);
  await approveTask(userId, taskId, (await task()).draft as never);
  await runTask(taskId);
  const other = await makeMeeting("b@localhost.test");
  expect(await listTodos(other.user.id)).toEqual([]);
  expect(await setTodoDone(other.user.id, taskId, true)).toBe(false);
  expect((await listTodos(userId))[0].completed).toBe(false);
});
