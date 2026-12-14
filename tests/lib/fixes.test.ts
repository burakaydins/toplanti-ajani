import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, llmUsage, meetings } from "@/db/schema";
import { getTranscriptionProvider, resetLimiters, runLLM } from "@/lib/ai/router";
import { extractAudio } from "@/lib/audio/ffmpeg";
import { getBoss, stopQueue } from "@/lib/queue/boss";
import { sweepStuck } from "@/lib/recover";
import { makeMeeting, resetDb } from "../helpers/db";
import { groqReply, setEnv } from "../helpers/fakes";

const gemini = vi.hoisted(() => ({ generateContent: vi.fn() }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = gemini;
  },
}));

const run = promisify(execFile);
const ask = () =>
  runLLM({
    kind: "analysis" as const,
    meetingId: null,
    system: "s",
    messages: [{ role: "user" as const, content: "u" }],
  });
const reply = (text: string, out = 10) => ({
  text,
  usageMetadata: { promptTokenCount: 10, candidatesTokenCount: out },
});
const tmpFile = async (name: string) => {
  const path = join(await mkdtemp(join(tmpdir(), "fx-")), name);
  await writeFile(path, "x");
  return path;
};

// Takılan iş taraması kuyruk tablolarına bakar; boş veritabanında önce kurulmaları gerekir.
beforeAll(async () => {
  await getBoss();
  await stopQueue();
});

beforeEach(async () => {
  await resetDb();
  await db.execute(sql`delete from pgboss.job`).catch(() => {});
  resetLimiters();
  gemini.generateContent.mockReset();
  setEnv({});
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => groqReply("groq")),
  );
});
afterEach(() => vi.unstubAllGlobals());

test("sessiz kayıt API çağrısından önce reddedilir", async () => {
  const dir = await mkdtemp(join(tmpdir(), "fx-"));
  const path = join(dir, "silent.wav");
  await run("ffmpeg", ["-y", "-f", "lavfi", "-i", "anullsrc", "-t", "5", path]);
  await expect(extractAudio(path, join(dir, "out"))).rejects.toThrow("kayıt sessiz");
});

test("whisper'ın sessizlikte uydurduğu segment atılır", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            segments: [
              { start: 0, end: 1, text: "Merhaba", no_speech_prob: 0.1, avg_logprob: -0.3 },
              { start: 1, end: 2, text: "Altyazı M.K.", no_speech_prob: 0.9, avg_logprob: -1.4 },
            ],
          }),
        ),
    ),
  );
  const provider = await getTranscriptionProvider(2, null);
  expect((await provider.transcribe(await tmpFile("a.mp3"), "tr")).map((s) => s.text)).toEqual([
    "Merhaba",
  ]);
});

test("gemini çıktısı sınırlanır ve eşzamanlı çağrılar bütçeyi delemez", async () => {
  await db
    .insert(llmUsage)
    .values({ provider: "gemini", model: "m", kind: "analysis", costUsd: 8.9 });
  gemini.generateContent.mockResolvedValue(reply("gemini", 12_500));
  const texts = (await Promise.all([ask(), ask()])).map((r) => r.text).sort();
  expect(texts).toEqual(["gemini", "groq"]);
  expect(gemini.generateContent.mock.calls[0][0].config.maxOutputTokens).toBe(16_000);
});

test("kredi bitmişse sonsuz beklemek yerine groq'a geçer", async () => {
  gemini.generateContent.mockRejectedValue(
    Object.assign(new Error("Your prepayment credits are depleted."), { status: 429 }),
  );
  expect((await ask()).text).toBe("groq");
});

test("ön ödeme bakiyesi bitince (402) groq'a geçer", async () => {
  gemini.generateContent.mockRejectedValue(
    Object.assign(new Error("Payment Required"), { status: 402 }),
  );
  expect((await ask()).text).toBe("groq");
});

test("gemini transkriptinde dakika:saniye damgası kabul edilir", async () => {
  setEnv({ TRANSCRIPTION_MODE: "gemini" });
  gemini.generateContent.mockResolvedValue(
    reply('[{"speaker":null,"start":"01:05","end":"1:02:00","text":"a"}]'),
  );
  const provider = await getTranscriptionProvider(2, null);
  expect(await provider.transcribe(await tmpFile("a.mp3"), "tr")).toEqual([
    { speaker: null, start: 65, end: 3720, text: "a" },
  ]);
});

test("sahipsiz kalan toplantı ve görev failed olur, taze olanlar kalır", async () => {
  const stuck = await makeMeeting("a@localhost.test");
  const fresh = await makeMeeting("b@localhost.test");
  const old = new Date(Date.now() - 10 * 60_000);
  await db
    .update(meetings)
    .set({ status: "analyzing", createdAt: old })
    .where(eq(meetings.id, stuck.meeting.id));
  const base = { meetingId: stuck.meeting.id, type: "email_draft" as const, instruction: "i" };
  await db.insert(agentTasks).values([
    { ...base, title: "yarim", status: "running", updatedAt: old },
    { ...base, title: "kuyrukta", status: "approved", updatedAt: old },
    { ...base, title: "yeni", status: "approved" },
  ]);

  await sweepStuck();

  const rows = await db.select().from(meetings);
  expect(rows.find((m) => m.id === stuck.meeting.id)?.status).toBe("failed");
  expect(rows.find((m) => m.id === fresh.meeting.id)?.status).toBe("scheduled");
  const tasks = await db.select().from(agentTasks);
  expect(tasks.map((t) => [t.title, t.status]).sort()).toEqual([
    ["kuyrukta", "failed"],
    ["yarim", "failed"],
    ["yeni", "approved"],
  ]);
});

test("kuyrukta canlı işi olan toplantıya dokunulmaz", async () => {
  const { meeting } = await makeMeeting();
  await db
    .update(meetings)
    .set({ createdAt: new Date(Date.now() - 10 * 60_000) })
    .where(eq(meetings.id, meeting.id));
  const { enqueue, stopQueue } = await import("@/lib/queue/boss");
  await enqueue("transcribe", { meetingId: meeting.id });
  await sweepStuck();
  await stopQueue();
  expect((await db.select().from(meetings))[0].status).toBe("scheduled");
});

test("yeni tekrar denenen eski toplantı ve başlangıç taraması doğru işlenir", async () => {
  const retried = await makeMeeting("a@localhost.test");
  const crashed = await makeMeeting("b@localhost.test");
  const old = new Date(Date.now() - 30 * 60_000);
  await db
    .update(meetings)
    .set({ createdAt: old, startedAt: new Date(), status: "scheduled" })
    .where(eq(meetings.id, retried.meeting.id));
  await db
    .update(meetings)
    .set({ status: "transcribing" })
    .where(eq(meetings.id, crashed.meeting.id));

  await sweepStuck(true);

  const rows = await db.select().from(meetings);
  expect(rows.find((m) => m.id === retried.meeting.id)?.status).toBe("scheduled");
  expect(rows.find((m) => m.id === crashed.meeting.id)?.status).toBe("failed");
});
