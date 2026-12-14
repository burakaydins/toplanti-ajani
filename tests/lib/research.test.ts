import { beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, llmUsage, meetings, transcripts } from "@/db/schema";
import { resetLimiters } from "@/lib/ai/router";
import { retryMeeting } from "@/lib/meetings";
import { purgeExpired } from "@/lib/retention";
import { approveTask, runTask } from "@/lib/tasks/approve";
import { makeMeeting, resetDb } from "../helpers/db";
import { setEnv } from "../helpers/fakes";

const gemini = vi.hoisted(() => ({ generateContent: vi.fn() }));
const enqueue = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = gemini;
  },
}));
vi.mock("@/lib/queue/boss", () => ({ enqueue }));

const question = "Uydurma rakiplerin fiyatları ne?";
const grounded = (queries = ["a", "b"], text = "Bulgu metni") => ({
  text,
  usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 },
  candidates: [
    {
      groundingMetadata: {
        webSearchQueries: queries,
        searchEntryPoint: { renderedContent: "<div>öneriler</div>" },
        groundingChunks: [
          { web: { uri: "https://ornek.test/1", title: "Kaynak 1" } },
          { web: { uri: "javascript:alert(1)", title: "kötü" } },
        ],
      },
    },
  ],
});

let userId: string;
let meetingId: string;
let taskId: string;
const task = async () => (await db.select().from(agentTasks).where(eq(agentTasks.id, taskId)))[0];
const searchEnv = (extra: Record<string, string> = {}) =>
  setEnv({ GEMINI_SEARCH_PRICE_PER_1000: "14", GEMINI_SEARCH_FREE_PER_MONTH: "3", ...extra });
const research = async () => {
  await approveTask(userId, taskId, { kind: "research", question });
  await runTask(taskId);
};

beforeEach(async () => {
  await resetDb();
  vi.resetAllMocks();
  resetLimiters();
  searchEnv();
  gemini.generateContent.mockResolvedValue(grounded());
  const made = await makeMeeting();
  userId = made.user.id;
  meetingId = made.meeting.id;
  const [row] = await db
    .insert(agentTasks)
    .values({ meetingId, type: "research", title: "t", instruction: "gizli bağlamlı istek" })
    .returning();
  taskId = row.id;
});

test("onaydan sonra yalnız onaylanan soru aranır, sonuç kaynaklarıyla kaydedilir", async () => {
  await research();
  const request = gemini.generateContent.mock.calls[0][0];
  expect(request.contents).toEqual([{ role: "user", parts: [{ text: question }] }]);
  expect(request.config.tools).toEqual([{ googleSearch: {} }]);
  expect(await task()).toMatchObject({
    status: "done",
    result: {
      kind: "research",
      text: "Bulgu metni",
      sources: [{ title: "Kaynak 1", url: "https://ornek.test/1" }],
      suggestionsHtml: "<div>öneriler</div>",
    },
  });
});

test("ücretsiz sınırı aşan aramalar harcamaya eklenir", async () => {
  await research();
  await db.update(agentTasks).set({ status: "failed" }).where(eq(agentTasks.id, taskId));
  await research();
  const rows = await db.select().from(llmUsage).orderBy(llmUsage.createdAt);
  const tokens = (100 * 1 + 50 * 4) / 1_000_000;
  expect(rows.map((r) => r.searches)).toEqual([2, 2]);
  expect(rows[0].costUsd).toBeCloseTo(tokens, 6);
  expect(rows[1].costUsd).toBeCloseTo(tokens + 0.014, 6);
});

test.each([
  ["arama fiyatı yoksa", { GEMINI_SEARCH_PRICE_PER_1000: "" }, "GEMINI_SEARCH_PRICE_PER_1000"],
  ["bütçe dolmuşsa", { MONTHLY_BUDGET_USD: "0" }, "bütçe"],
])("%s arama yapılmaz", async (_name, extra, message) => {
  searchEnv(extra);
  await research();
  expect(gemini.generateContent).not.toHaveBeenCalled();
  expect((await task()).status).toBe("failed");
  expect((await task()).error).toContain(message);
});

test("iki yıldan eski araştırma sonucu silinir", async () => {
  await research();
  const old = new Date(Date.now() - 731 * 86_400_000);
  await db.update(agentTasks).set({ updatedAt: old }).where(eq(agentTasks.id, taskId));
  await purgeExpired();
  expect((await task()).result).toBeNull();
});

test("başarısız toplantı kaldığı adımdan yeniden denenir", async () => {
  const fail = () =>
    db.update(meetings).set({ status: "failed" }).where(eq(meetings.id, meetingId));
  await fail();
  expect(await retryMeeting(userId, meetingId)).toBe(true);
  expect(enqueue).toHaveBeenLastCalledWith("transcribe", { meetingId });
  expect(await retryMeeting(userId, meetingId)).toBe(false);

  await db.insert(transcripts).values({ meetingId, segments: [], provider: "gemini" });
  await fail();
  await retryMeeting(userId, meetingId);
  expect(enqueue).toHaveBeenLastCalledWith("transcribe", { meetingId });

  await db
    .update(transcripts)
    .set({ segments: [{ speaker: null, start: 0, end: 1, text: "selam" }] });
  await fail();
  await retryMeeting(userId, meetingId);
  expect(enqueue).toHaveBeenLastCalledWith("analyze", { meetingId });
});
