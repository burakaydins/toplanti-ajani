import { eq } from "drizzle-orm";
import { db } from "@/db";
import { meetings, transcripts } from "@/db/schema";
import { QuotaError } from "@/lib/ai/errors";
import { analyzeMeeting } from "@/lib/analysis/analyze";
import { AudioError } from "@/lib/audio/ffmpeg";
import { transcribeMeeting } from "@/lib/audio/transcribe";
import { prepareDrafts } from "@/lib/tasks/executor";
import { enqueue } from "./boss";

const update = (id: string, values: Partial<typeof meetings.$inferInsert>) =>
  db.update(meetings).set(values).where(eq(meetings.id, id));

async function transcribe(meetingId: string) {
  await update(meetingId, { status: "transcribing", error: null, waitingUntil: null });
  await transcribeMeeting(meetingId);
  const [row] = await db.select().from(transcripts).where(eq(transcripts.meetingId, meetingId));
  if (!row?.segments.length) throw new AudioError("Ses bulunamadı: kayıtta konuşma yok");
  await update(meetingId, { status: "analyzing" });
  await enqueue("analyze", { meetingId });
}

async function analyze(meetingId: string) {
  await update(meetingId, { status: "analyzing", error: null, waitingUntil: null });
  await analyzeMeeting(meetingId);
  await prepareDrafts(meetingId);
  await update(meetingId, { status: "done" });
  await enqueue("notify", { meetingId });
}

export async function runMeetingStep(
  meetingId: string,
  step: "transcribe" | "analyze",
  lastAttempt = false,
): Promise<void> {
  const [exists] = await db.select().from(meetings).where(eq(meetings.id, meetingId));
  if (!exists || ["done", "failed"].includes(exists.status)) return;
  try {
    await (step === "transcribe" ? transcribe : analyze)(meetingId);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof QuotaError) {
      const waitingUntil = new Date(Date.now() + error.retryAfterSec * 1000);
      await update(meetingId, { status: "waiting_quota", error: message, waitingUntil });
      await enqueue(step, { meetingId }, { startAfterSec: error.retryAfterSec });
      return;
    }
    if (error instanceof AudioError) {
      await update(meetingId, { status: "failed", error: message });
      return;
    }
    await update(
      meetingId,
      lastAttempt ? { status: "failed", error: message } : { error: message },
    );
    throw error;
  }
}
