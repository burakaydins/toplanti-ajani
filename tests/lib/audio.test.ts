import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { meetings, transcripts } from "@/db/schema";
import { extractAudio } from "@/lib/audio/ffmpeg";
import { transcribeMeeting } from "@/lib/audio/transcribe";
import { makeMeeting, resetDb } from "../helpers/db";
import { setEnv } from "../helpers/fakes";

const run = promisify(execFile);
const sine = (path: string, seconds: number) =>
  run("ffmpeg", ["-y", "-f", "lavfi", "-i", `sine=duration=${seconds}`, "-ac", "1", path]);

beforeEach(resetDb);
afterEach(() => vi.unstubAllGlobals());

test("uzun ses 600 saniyelik parçalara bölünür", async () => {
  const dir = await mkdtemp(join(tmpdir(), "au-"));
  await sine(join(dir, "in.wav"), 1250);
  const { chunks, durationSec } = await extractAudio(join(dir, "in.wav"), join(dir, "out"));
  expect(chunks).toHaveLength(3);
  expect(Math.round(durationSec)).toBe(1250);
}, 60_000);

test("parça zamanları kaydırılır, yüklenen dosya silinir", async () => {
  const dir = await mkdtemp(join(tmpdir(), "au-"));
  setEnv({ DATA_DIR: dir });
  await mkdir(join(dir, "uploads"));
  const source = join(dir, "uploads", "a.wav");
  await sine(source, 700);
  const { meeting } = await makeMeeting();
  await db.update(meetings).set({ audioPath: source }).where(eq(meetings.id, meeting.id));
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () => new Response(JSON.stringify({ segments: [{ start: 1, end: 2, text: "a" }] })),
    ),
  );

  await transcribeMeeting(meeting.id);

  const [row] = await db.select().from(transcripts);
  expect(row.segments.map((s) => s.start)).toEqual([1, 601]);
  await expect(access(source)).rejects.toThrow();
}, 60_000);

test("boş dönen transkript önbelleğe yapışmaz, tekrar denemede yeniden çalışır", async () => {
  const dir = await mkdtemp(join(tmpdir(), "au-"));
  setEnv({ DATA_DIR: dir });
  await mkdir(join(dir, "uploads"));
  const source = join(dir, "uploads", "b.wav");
  await sine(source, 3);
  const { meeting } = await makeMeeting();
  await db.update(meetings).set({ audioPath: source }).where(eq(meetings.id, meeting.id));

  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      calls++;
      const segments = calls === 1 ? [] : [{ start: 0, end: 1, text: "merhaba" }];
      return new Response(JSON.stringify({ segments }));
    }),
  );

  await transcribeMeeting(meeting.id);
  expect(await db.select().from(transcripts)).toHaveLength(0);

  // Eski sürümden kalma boş transkript satırı olsa bile tekrar deneme takılmaz.
  await db.insert(transcripts).values({ meetingId: meeting.id, segments: [], provider: "groq" });
  await transcribeMeeting(meeting.id);

  const [row] = await db.select().from(transcripts);
  expect(calls).toBe(2);
  expect(row.segments.map((s) => s.text)).toEqual(["merhaba"]);
}, 60_000);
