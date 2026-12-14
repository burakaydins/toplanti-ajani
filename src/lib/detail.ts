import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, meetingNotes, transcripts } from "@/db/schema";
import { getMeeting } from "./meetings";

export async function getMeetingDetail(userId: string, id: string) {
  const meeting = await getMeeting(userId, id);
  if (!meeting) return null;
  const [[transcript], [notes], tasks] = await Promise.all([
    db.select().from(transcripts).where(eq(transcripts.meetingId, id)),
    db.select().from(meetingNotes).where(eq(meetingNotes.meetingId, id)),
    db
      .select()
      .from(agentTasks)
      .where(eq(agentTasks.meetingId, id))
      .orderBy(asc(agentTasks.timestampSec), asc(agentTasks.createdAt)),
  ]);
  return { meeting, transcript: transcript ?? null, notes: notes ?? null, tasks };
}
export type MeetingDetail = NonNullable<Awaited<ReturnType<typeof getMeetingDetail>>>;
