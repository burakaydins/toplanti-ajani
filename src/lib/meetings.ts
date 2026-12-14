import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { meetings, transcripts } from "@/db/schema";
import { enqueue } from "@/lib/queue/boss";

export const isUuid = (value: string) => z.uuid().safeParse(value).success;

export async function getMeeting(userId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select()
    .from(meetings)
    .where(and(eq(meetings.id, id), eq(meetings.userId, userId)));
  return row ?? null;
}

export function listMeetings(userId: string) {
  return db
    .select()
    .from(meetings)
    .where(eq(meetings.userId, userId))
    .orderBy(desc(meetings.createdAt));
}

/** Başarısız toplantıyı kaldığı adımdan yeniden kuyruğa koyar. */
export async function retryMeeting(userId: string, id: string): Promise<boolean> {
  if (!(await getMeeting(userId, id))) return false;
  const [claimed] = await db
    .update(meetings)
    .set({ status: "scheduled", error: null, waitingUntil: null, startedAt: new Date() })
    .where(and(eq(meetings.id, id), eq(meetings.status, "failed")))
    .returning();
  if (!claimed) return false;
  const [transcript] = await db.select().from(transcripts).where(eq(transcripts.meetingId, id));
  // Konuşmasız çıkan bir transkript varsa analiz değil, yazıya dökme adımı çalışır.
  const step = transcript?.segments.length ? "analyze" : "transcribe";
  try {
    await enqueue(step, { meetingId: id });
  } catch (error) {
    await db
      .update(meetings)
      .set({ status: "failed", error: "Kuyruğa alınamadı" })
      .where(eq(meetings.id, id));
    throw error;
  }
  return true;
}
