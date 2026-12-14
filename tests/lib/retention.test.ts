import { access, mkdir, mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { llmUsage, meetings } from "@/db/schema";
import { backupDatabase } from "@/lib/backup";
import { purgeExpired } from "@/lib/retention";
import { makeMeeting, resetDb } from "../helpers/db";
import { setEnv } from "../helpers/fakes";

let dir: string;
beforeEach(async () => {
  await resetDb();
  dir = await mkdtemp(join(tmpdir(), "re-"));
  setEnv({ DATA_DIR: dir });
});

test("süresi dolan toplantı ve dosyaları silinir, kullanım kaydı kalır", async () => {
  const now = new Date("2026-12-14T00:00:00Z");
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
  const old = await makeMeeting("a@localhost.test");
  const fresh = await makeMeeting("b@localhost.test");
  const audio = join(dir, "audio", old.meeting.id);
  await mkdir(audio, { recursive: true });
  await writeFile(join(audio, "chunk_000.mp3"), "x");
  await db
    .update(meetings)
    .set({ createdAt: daysAgo(91), audioPath: audio, status: "done" })
    .where(eq(meetings.id, old.meeting.id));
  await db
    .update(meetings)
    .set({ createdAt: daysAgo(89) })
    .where(eq(meetings.id, fresh.meeting.id));
  await db
    .insert(llmUsage)
    .values({ meetingId: old.meeting.id, provider: "groq", model: "m", kind: "analysis" });

  expect(await purgeExpired(now)).toBe(1);
  expect((await db.select().from(meetings)).map((m) => m.id)).toEqual([fresh.meeting.id]);
  await expect(access(audio)).rejects.toThrow();
  expect(await db.select().from(llmUsage)).toHaveLength(1);
});

test("yalnızca son 7 yedek tutulur", async () => {
  const dump = async (path: string) => writeFile(path, "yedek");
  for (let day = 1; day <= 9; day++) {
    await backupDatabase(dump, new Date(Date.UTC(2026, 11, day)));
  }
  const files = (await readdir(join(dir, "backups"))).sort();
  expect(files).toHaveLength(7);
  expect(files[0]).toContain("2026-12-03");
});
