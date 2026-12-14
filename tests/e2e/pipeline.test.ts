import { execFile } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { agentTasks, meetings, users } from "@/db/schema";
import { resetLimiters } from "@/lib/ai/router";
import { runMeetingStep } from "@/lib/queue/handlers";
import { approveTask, runTask } from "@/lib/tasks/approve";
import type { Draft } from "@/lib/tasks/types";
import { resetDb } from "../helpers/db";
import { groqReply, setEnv } from "../helpers/fakes";

const mocks = vi.hoisted(() => ({ userId: "", sendMail: vi.fn(), enqueue: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  Unauthorized: class extends Error {},
  requireUserId: async () => mocks.userId,
}));
vi.mock("@/lib/mail", () => ({ sendMail: mocks.sendMail, mailConfigured: () => true }));
vi.mock("@/lib/queue/boss", () => ({ enqueue: mocks.enqueue }));
const { POST } = await import("@/app/api/meetings/upload/route");

const quote = "Asistan, bunu ekibe e-posta olarak hazırla.";
const found = {
  type: "email_draft",
  title: "Ekibe e-posta",
  instruction: "Ekibe e-posta hazırla",
  sourceQuote: quote,
  timestampSec: 1,
  requestedBy: null,
  params: { recipients: [], dueDate: null },
};

function fakeGroq(url: string, init: RequestInit) {
  if (url.endsWith("/audio/transcriptions")) {
    return new Response(JSON.stringify({ segments: [{ start: 1, end: 4, text: quote }] }));
  }
  const system: string = JSON.parse(String(init.body)).messages[0].content;
  if (system.startsWith("GÖREV TESPİTİ")) return groqReply(JSON.stringify({ tasks: [found] }));
  if (system.startsWith("Toplantıda istenen e-postanın")) {
    return groqReply(JSON.stringify({ subject: "Konu", body: "Metin" }));
  }
  return groqReply(
    JSON.stringify({
      summary: "Özet.",
      topics: [],
      decisions: [],
      actionItems: [],
      openQuestions: [],
      feedback: { agendaDrift: [], unresolved: [], suggestions: [] },
      suggestedTasks: [],
    }),
  );
}

beforeEach(async () => {
  await resetDb();
  resetLimiters();
  const dir = await mkdtemp(join(tmpdir(), "e2e-"));
  setEnv({ DATA_DIR: dir, LLM_MODE: "free", BOT_NAME: "Robo" });
  mocks.sendMail.mockResolvedValue({ messageId: "m" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => fakeGroq(url, init)),
  );
});
afterAll(() => vi.unstubAllGlobals());

test("yüklemeden e-posta gönderimine kadar", async () => {
  const [user] = await db
    .insert(users)
    .values({ email: "u@localhost.test", passwordHash: "x" })
    .returning();
  mocks.userId = user.id;
  const wav = join(await mkdtemp(join(tmpdir(), "e2e-src-")), "a.wav");
  await promisify(execFile)("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=duration=5", wav]);

  const response = await POST(
    new Request("http://x/api/meetings/upload?filename=a.wav", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: new Uint8Array(await readFile(wav)),
    }),
  );
  const { id } = await response.json();
  await runMeetingStep(id, "transcribe");
  await runMeetingStep(id, "analyze");
  expect((await db.select().from(meetings))[0]).toMatchObject({ status: "done", error: null });

  const [task] = await db.select().from(agentTasks);
  expect(task).toMatchObject({ confidence: "explicit", status: "pending_approval" });
  expect(mocks.sendMail).not.toHaveBeenCalled();

  const draft = { ...(task.draft as Draft & { kind: "email" }), to: ["ekip@ornek.test"] };
  expect(await approveTask(user.id, task.id, draft)).toBe("ok");
  await runTask(task.id);
  expect((await db.select().from(agentTasks))[0].status).toBe("done");
  expect(mocks.sendMail).toHaveBeenCalledTimes(1);
}, 60_000);
