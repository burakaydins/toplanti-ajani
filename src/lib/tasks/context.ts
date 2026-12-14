import { eq } from "drizzle-orm";
import { db } from "@/db";
import { meetingNotes } from "@/db/schema";
import type { Meeting, Task } from "./types";

export async function taskContext(task: Task, meeting: Meeting) {
  const [notes] = await db
    .select()
    .from(meetingNotes)
    .where(eq(meetingNotes.meetingId, meeting.id));
  const data = {
    toplantiBasligi: meeting.title,
    istek: task.instruction,
    kaynakCumle: task.sourceQuote,
    ozet: notes?.summary,
    kararlar: notes?.decisions,
    aksiyonlar: notes?.actionItems,
  };
  return `<toplanti>\n${JSON.stringify(data, null, 1).replaceAll("</toplanti>", "")}\n</toplanti>`;
}
