import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { extname, join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { db } from "@/db";
import { meetings } from "@/db/schema";
import { requireUserId, Unauthorized } from "@/lib/auth";
import { env } from "@/lib/env";
import { enqueue } from "@/lib/queue/boss";

const ALLOWED = [".mp4", ".m4a", ".mp3", ".wav"];
const fail = (status: number, error: string) => Response.json({ error }, { status });
class TooLarge extends Error {}

export async function POST(request: Request) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch (error) {
    if (error instanceof Unauthorized) return fail(401, error.message);
    throw error;
  }
  // Bu içerik türü başka bir siteden ön denetimsiz gönderilemez.
  if (request.headers.get("content-type") !== "application/octet-stream") {
    return fail(415, "İçerik türü application/octet-stream olmalı");
  }
  const query = new URL(request.url).searchParams;
  const filename = query.get("filename") ?? "";
  const extension = extname(filename).toLowerCase();
  if (!ALLOWED.includes(extension)) return fail(400, `Desteklenen türler: ${ALLOWED.join(", ")}`);
  if (!request.body) return fail(400, "Dosya boş");

  const { DATA_DIR, MAX_UPLOAD_MB } = env();
  const max = MAX_UPLOAD_MB * 1024 * 1024;
  const tooLarge = `Dosya ${MAX_UPLOAD_MB} MB sınırını aşıyor`;
  if (Number(request.headers.get("content-length")) > max) return fail(413, tooLarge);

  const dir = join(DATA_DIR, "uploads");
  await mkdir(dir, { recursive: true });
  const path = join(dir, `${randomUUID()}${extension}`);
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      done(size > max ? new TooLarge() : null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(request.body as never), limit, createWriteStream(path));
  } catch (error) {
    await rm(path, { force: true });
    if (error instanceof TooLarge) return fail(413, tooLarge);
    throw error;
  }
  if (size === 0) {
    await rm(path, { force: true });
    return fail(400, "Dosya boş");
  }

  const title = query.get("title")?.trim() || filename;
  const [meeting] = await db
    .insert(meetings)
    .values({ userId, source: "upload", title, audioPath: path, status: "scheduled" })
    .returning({ id: meetings.id });
  await enqueue("transcribe", { meetingId: meeting.id });
  return Response.json({ id: meeting.id }, { status: 201 });
}
