import { rm } from "node:fs/promises";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, meetings } from "@/db/schema";
import { audioDir } from "./audio/transcribe";
import { getSettings } from "./settings";

export async function purgeExpired(now = new Date()): Promise<number> {
  const { retentionDays } = await getSettings();
  const limit = new Date(now.getTime() - retentionDays * 86_400_000);
  const expired = await db.select().from(meetings).where(lt(meetings.createdAt, limit));
  for (const meeting of expired) {
    // Dosyalar önce silinir: yarıda kalırsa kayıt durur ve yarın yeniden denenir.
    if (meeting.audioPath) await rm(meeting.audioPath, { recursive: true, force: true });
    await rm(audioDir(meeting.id), { recursive: true, force: true });
    await db.delete(meetings).where(eq(meetings.id, meeting.id));
  }
  // Google'ın şartı: arama sonuçları en çok iki yıl saklanabilir.
  await db
    .update(agentTasks)
    .set({ result: null })
    .where(
      and(
        eq(agentTasks.type, "research"),
        lt(agentTasks.updatedAt, new Date(now.getTime() - 730 * 86_400_000)),
      ),
    );
  return expired.length;
}
