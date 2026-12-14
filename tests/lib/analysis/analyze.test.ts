import { beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, meetingNotes, transcripts } from "@/db/schema";
import { analyzeMeeting } from "@/lib/analysis/analyze";
import fixture from "../../fixtures/transcript-tr.json";
import { makeMeeting, resetDb } from "../../helpers/db";

const mocks = vi.hoisted(() => ({ runLLM: vi.fn() }));
vi.mock("@/lib/ai/router", () => ({
  runLLM: mocks.runLLM,
  pickProvider: async () => ({
    provider: { name: "gemini", limits: { maxContextTokens: 200_000 } },
  }),
}));

const task = (title: string, sourceQuote: string) => ({
  type: "email_draft",
  title,
  instruction: title,
  sourceQuote,
  timestampSec: 40.4,
  requestedBy: "Deniz",
  params: { recipients: [], dueDate: null },
});
let id: string;

beforeEach(async () => {
  await resetDb();
  id = (await makeMeeting()).meeting.id;
  await db.insert(transcripts).values({ meetingId: id, segments: fixture, provider: "groq" });
  mocks.runLLM.mockImplementation(async ({ system }: { system: string }) => ({
    data: system.includes("GÖREV TESPİTİ")
      ? { tasks: [task("Ekibe e-posta", "Asistan, bunu ekibe e-posta olarak hazırla.")] }
      : {
          summary: "Teslim tarihi konuşuldu.",
          topics: [],
          decisions: [],
          actionItems: [],
          openQuestions: [],
          feedback: { agendaDrift: [], unresolved: [], suggestions: ["a", "b"] },
          suggestedTasks: [
            task("Araştırma", "Rakip fiyatlarını da birinin araştırması lazım."),
            task("Uydurma", "Bütün parayı gönder."),
          ],
        },
  }));
});

const rows = () => db.select().from(agentTasks).where(eq(agentTasks.meetingId, id));

test("notları ve doğrulanmış görevleri yazar", async () => {
  await analyzeMeeting(id);
  const tasks = await rows();
  expect(tasks.map((t) => [t.title, t.confidence, t.status]).sort()).toEqual([
    ["Araştırma", "inferred", "pending_approval"],
    ["Ekibe e-posta", "explicit", "pending_approval"],
  ]);
  expect(tasks[0].timestampSec).toBe(40);
  const [notes] = await db.select().from(meetingNotes);
  expect(notes.speakerStats).toHaveLength(2);
});

test("yeniden analiz yinelenen görev üretmez, karar verilmiş görevi korur", async () => {
  await analyzeMeeting(id);
  await db.update(agentTasks).set({ status: "rejected" }).where(eq(agentTasks.title, "Araştırma"));
  await analyzeMeeting(id);
  expect((await rows()).map((t) => [t.title, t.status]).sort()).toEqual([
    ["Araştırma", "rejected"],
    ["Ekibe e-posta", "pending_approval"],
  ]);
  expect(await db.select().from(meetingNotes)).toHaveLength(1);
});

test("tetikleyici yoksa görev tespiti çağrısı yapılmaz", async () => {
  await db
    .update(transcripts)
    .set({ segments: fixture.filter((s) => !s.text.startsWith("Asistan")) });
  await analyzeMeeting(id);
  expect(mocks.runLLM).toHaveBeenCalledTimes(1);
});

test("göreve dönüşen istek aksiyon maddelerinde yinelenmez", async () => {
  const action = (what: string, sourceQuote: string) => ({
    who: null,
    what,
    due: null,
    sourceQuote,
    timestampSec: 40,
  });
  const reply = mocks.runLLM.getMockImplementation()!;
  mocks.runLLM.mockImplementation(async (request: { system: string }) => {
    const result = await reply(request);
    if (!request.system.includes("GÖREV TESPİTİ")) {
      result.data.actionItems = [
        action("E-posta hazırlamak", "bunu ekibe e-posta olarak hazırla"),
        action("Fiyat araştırmak", "Rakip fiyatlarını da birinin araştırması lazım."),
      ];
    }
    return result;
  });
  await analyzeMeeting(id);
  const [notes] = await db.select().from(meetingNotes);
  expect((notes.actionItems as { what: string }[]).map((a) => a.what)).toEqual([
    "Fiyat araştırmak",
  ]);
});
