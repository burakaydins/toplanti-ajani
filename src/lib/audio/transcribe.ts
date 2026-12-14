import { access, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { meetings, transcripts, type Segment } from "@/db/schema";
import { getTranscriptionProvider } from "@/lib/ai/router";
import { env } from "@/lib/env";
import { AudioError, CHUNK_SECONDS, extractAudio, listChunks, probeDuration } from "./ffmpeg";

export const audioDir = (meetingId: string) => join(env().DATA_DIR, "audio", meetingId);

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

async function prepareChunks(meetingId: string, audioPath: string): Promise<string[]> {
  const dir = audioDir(meetingId);
  if (!(await exists(audioPath))) throw new AudioError("Ses bulunamadı");
  if ((await stat(audioPath)).isDirectory()) return listChunks(audioPath);

  // Yarım kalmış bir çıkarma, tamamlanmış sanılmasın diye geçici klasöre yazılır.
  const partial = `${dir}.partial`;
  await rm(partial, { recursive: true, force: true });
  await extractAudio(audioPath, partial);
  await rm(dir, { recursive: true, force: true });
  await rename(partial, dir);
  await db.update(meetings).set({ audioPath: dir }).where(eq(meetings.id, meetingId));
  await rm(audioPath, { force: true });
  return listChunks(dir);
}

export async function transcribeMeeting(meetingId: string): Promise<void> {
  const [done] = await db.select().from(transcripts).where(eq(transcripts.meetingId, meetingId));
  if (done?.segments.length) return;
  if (done) await db.delete(transcripts).where(eq(transcripts.id, done.id));
  const [meeting] = await db.select().from(meetings).where(eq(meetings.id, meetingId));
  if (!meeting?.audioPath) throw new AudioError("Ses bulunamadı");

  const chunks = await prepareChunks(meetingId, meeting.audioPath);
  const segments: Segment[] = [];
  let provider = env().TRANSCRIPTION_MODE;
  for (const [index, chunk] of chunks.entries()) {
    // Kota beklemesinden sonra biten parçalar yeniden gönderilmez.
    const cache = `${chunk}.json`;
    let part: Segment[];
    if (await exists(cache)) {
      part = JSON.parse(await readFile(cache, "utf8"));
    } else {
      const seconds = await probeDuration(chunk);
      const transcriber = await getTranscriptionProvider(seconds, meetingId);
      provider = transcriber.name;
      part = await transcriber.transcribe(chunk, "tr");
      await writeFile(cache, JSON.stringify(part));
    }
    const offset = index * CHUNK_SECONDS;
    segments.push(...part.map((s) => ({ ...s, start: s.start + offset, end: s.end + offset })));
  }
  if (!segments.length) {
    await Promise.all(chunks.map((chunk) => rm(`${chunk}.json`, { force: true })));
    return;
  }
  await db.insert(transcripts).values({ meetingId, segments, provider }).onConflictDoNothing();
}
