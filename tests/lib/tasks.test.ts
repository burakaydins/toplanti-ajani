import { beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks } from "@/db/schema";
import { approveTask, InvalidDraft, rejectTask, runTask } from "@/lib/tasks/approve";
import { prepareDrafts } from "@/lib/tasks/executor";
import { makeMeeting, resetDb } from "../helpers/db";

const mocks = vi.hoisted(() => ({ enqueue: vi.fn(), sendMail: vi.fn(), runLLM: vi.fn() }));
vi.mock("@/lib/queue/boss", () => ({ enqueue: mocks.enqueue }));
vi.mock("@/lib/mail", () => ({ sendMail: mocks.sendMail }));
vi.mock("@/lib/ai/router", () => ({ runLLM: mocks.runLLM }));

const draft = { kind: "email" as const, to: ["a@ornek.test"], subject: "Konu", body: "Metin" };
let userId: string;
let meetingId: string;
let taskId: string;
const task = async () => (await db.select().from(agentTasks).where(eq(agentTasks.id, taskId)))[0];

beforeEach(async () => {
  await resetDb();
  vi.resetAllMocks();
  mocks.sendMail.mockResolvedValue({ messageId: "m1" });
  const made = await makeMeeting();
  userId = made.user.id;
  meetingId = made.meeting.id;
  const [row] = await db
    .insert(agentTasks)
    .values({ meetingId, type: "email_draft", title: "t", instruction: "i" })
    .returning();
  taskId = row.id;
});

test("iki kez onay tek yürütme kuyruğa koyar", async () => {
  expect(await approveTask(userId, taskId, draft)).toBe("ok");
  expect(await approveTask(userId, taskId, draft)).toBe("conflict");
  expect(mocks.enqueue).toHaveBeenCalledTimes(1);
});

test("yürütme iki kez çalışsa da e-posta bir kez gider", async () => {
  await approveTask(userId, taskId, draft);
  await Promise.all([runTask(taskId), runTask(taskId)]);
  await runTask(taskId);
  expect(mocks.sendMail).toHaveBeenCalledTimes(1);
  expect(mocks.sendMail).toHaveBeenCalledWith({ to: draft.to, subject: "Konu", text: "Metin" });
  expect((await task()).status).toBe("done");
});

test("onaysız görev hiçbir şey göndermez", async () => {
  await runTask(taskId);
  expect(mocks.sendMail).not.toHaveBeenCalled();
  expect((await task()).status).toBe("pending_approval");
});

test.each([
  [[], "En az bir alıcı gerekli"],
  [["gecersiz"], "Geçersiz e-posta adresi"],
])("alıcı %j ise anlaşılır hatayla onaylanmaz", async (to, message) => {
  const attempt = approveTask(userId, taskId, { ...draft, to });
  await expect(attempt).rejects.toMatchObject({ name: "InvalidDraft", message });
  expect((await task()).status).toBe("pending_approval");
});

test("SMTP hatası görevi failed yapar", async () => {
  mocks.sendMail.mockRejectedValue(new Error("bağlanamadı"));
  await approveTask(userId, taskId, draft);
  await runTask(taskId);
  expect(await task()).toMatchObject({ status: "failed", error: "bağlanamadı" });
});

test("reddedilen görev onaylanamaz, başkasının görevi bulunamaz", async () => {
  const other = await makeMeeting("b@localhost.test");
  expect(await approveTask(other.user.id, taskId, draft)).toBe("not_found");
  expect(await rejectTask(other.user.id, taskId)).toBe("not_found");
  expect(await rejectTask(userId, taskId)).toBe("ok");
  expect(await approveTask(userId, taskId, draft)).toBe("conflict");
});

test("Faz 2 görev türü onaylanamaz", async () => {
  await db.update(agentTasks).set({ type: "research" }).where(eq(agentTasks.id, taskId));
  await expect(approveTask(userId, taskId, draft)).rejects.toThrow(InvalidDraft);
});

test("taslak hazırlanır; alıcılardan yalnız geçerli adresler alınır", async () => {
  await db
    .update(agentTasks)
    .set({ params: { recipients: ["Ece", "ece@ornek.test"], dueDate: null } })
    .where(eq(agentTasks.id, taskId));
  mocks.runLLM.mockResolvedValue({ data: { subject: "S", body: "B" } });
  await prepareDrafts(meetingId);
  expect((await task()).draft).toEqual({
    kind: "email",
    to: ["ece@ornek.test"],
    subject: "S",
    body: "B",
  });
  expect(mocks.sendMail).not.toHaveBeenCalled();
});

test("taslak hatası yutulur", async () => {
  mocks.runLLM.mockRejectedValue(new Error("model yok"));
  await expect(prepareDrafts(meetingId)).resolves.toBeUndefined();
  expect((await task()).draft).toBeNull();
});
