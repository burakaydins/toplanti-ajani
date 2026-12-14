import { beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { meetings, transcripts } from "@/db/schema";
import { QuotaError } from "@/lib/ai/errors";
import { AudioError } from "@/lib/audio/ffmpeg";
import { runMeetingStep } from "@/lib/queue/handlers";
import { makeMeeting, resetDb } from "../helpers/db";

const mocks = vi.hoisted(() => ({
  enqueue: vi.fn(),
  transcribe: vi.fn(),
  analyze: vi.fn(),
}));
vi.mock("@/lib/queue/boss", () => ({ enqueue: mocks.enqueue }));
vi.mock("@/lib/audio/transcribe", () => ({ transcribeMeeting: mocks.transcribe }));
vi.mock("@/lib/tasks/executor", () => ({ prepareDrafts: vi.fn() }));
vi.mock("@/lib/analysis/analyze", () => ({ analyzeMeeting: mocks.analyze }));

let id: string;
const meeting = async () => (await db.select().from(meetings).where(eq(meetings.id, id)))[0];
const saveTranscript = (text: string) =>
  db.insert(transcripts).values({
    meetingId: id,
    provider: "groq",
    segments: text ? [{ speaker: null, start: 0, end: 1, text }] : [],
  });

beforeEach(async () => {
  await resetDb();
  vi.resetAllMocks();
  id = (await makeMeeting()).meeting.id;
});

test("kota dolunca bekler ve işi yeniden kuyruğa koyar", async () => {
  mocks.transcribe.mockRejectedValue(new QuotaError("dolu", 120));
  await runMeetingStep(id, "transcribe");
  const row = await meeting();
  expect(row.status).toBe("waiting_quota");
  expect(row.waitingUntil!.getTime() - Date.now()).toBeGreaterThan(100_000);
  expect(mocks.enqueue).toHaveBeenCalledWith(
    "transcribe",
    { meetingId: id },
    { startAfterSec: 120 },
  );
});

test("ses yoksa hemen başarısız olur, analiz başlamaz", async () => {
  mocks.transcribe.mockRejectedValue(new AudioError("Ses bulunamadı"));
  await runMeetingStep(id, "transcribe");
  expect(await meeting()).toMatchObject({ status: "failed", error: "Ses bulunamadı" });
  expect(mocks.enqueue).not.toHaveBeenCalled();
});

test("boş transkript analiz edilmez", async () => {
  mocks.transcribe.mockImplementation(() => saveTranscript(""));
  await runMeetingStep(id, "transcribe");
  expect((await meeting()).status).toBe("failed");
  expect(mocks.enqueue).not.toHaveBeenCalled();
});

test("başarılı akış done olur ve bildirim kuyruğa girer", async () => {
  mocks.transcribe.mockImplementation(() => saveTranscript("merhaba"));
  await runMeetingStep(id, "transcribe");
  expect((await meeting()).status).toBe("analyzing");
  expect(mocks.enqueue).toHaveBeenLastCalledWith("analyze", { meetingId: id });
  await runMeetingStep(id, "analyze");
  expect((await meeting()).status).toBe("done");
  expect(mocks.enqueue).toHaveBeenLastCalledWith("notify", { meetingId: id });
});

test("başka hata yeniden denenir, son denemede failed olur", async () => {
  mocks.transcribe.mockRejectedValue(new Error("ağ hatası"));
  await expect(runMeetingStep(id, "transcribe")).rejects.toThrow("ağ hatası");
  expect((await meeting()).status).toBe("transcribing");
  await expect(runMeetingStep(id, "transcribe", true)).rejects.toThrow("ağ hatası");
  expect(await meeting()).toMatchObject({ status: "failed", error: "ağ hatası" });
});

test("tamamlanmış ya da başarısız toplantıda gecikmiş iş yeniden çalışmaz", async () => {
  await db.update(meetings).set({ status: "done" }).where(eq(meetings.id, id));
  await runMeetingStep(id, "analyze");
  expect(mocks.analyze).not.toHaveBeenCalled();

  await db.update(meetings).set({ status: "failed" }).where(eq(meetings.id, id));
  await runMeetingStep(id, "transcribe");
  expect(mocks.transcribe).not.toHaveBeenCalled();
});
