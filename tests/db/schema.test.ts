import { beforeEach, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, llmUsage, meetingNotes, meetings, transcripts } from "@/db/schema";
import { makeMeeting, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("toplantı silinince bağlı kayıtlar silinir, kullanım kaydı kalır", async () => {
  const { meeting } = await makeMeeting();
  const meetingId = meeting.id;
  await db.insert(transcripts).values({ meetingId, segments: [], provider: "groq" });
  await db.insert(meetingNotes).values({ meetingId, summary: "özet" });
  await db.insert(agentTasks).values({ meetingId, type: "document", title: "t", instruction: "i" });
  await db.insert(llmUsage).values({ meetingId, provider: "gemini", model: "m", kind: "analysis" });

  await db.delete(meetings).where(eq(meetings.id, meetingId));

  expect(await db.select().from(transcripts)).toHaveLength(0);
  expect(await db.select().from(meetingNotes)).toHaveLength(0);
  expect(await db.select().from(agentTasks)).toHaveLength(0);
  const usage = await db.select().from(llmUsage);
  expect(usage).toHaveLength(1);
  expect(usage[0].meetingId).toBeNull();
});
