import { mkdir, mkdtemp, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { meetings, users } from "@/db/schema";
import { importRecordings } from "@/lib/recordings";
import { resetDb } from "../helpers/db";
import { setEnv } from "../helpers/fakes";

const enqueue = vi.hoisted(() => vi.fn());
vi.mock("@/lib/queue/boss", () => ({ enqueue }));

const MIN = 60_000;
const start = Date.parse("2026-01-10T10:00:00Z");
let root: string;

async function file(path: string, at: number, content = "x") {
  const full = join(root, path);
  await mkdir(join(full, ".."), { recursive: true });
  await writeFile(full, content);
  await utimes(full, at / 1000, at / 1000);
}
const titles = async () => (await db.select().from(meetings)).map((m) => m.title).sort();

beforeEach(async () => {
  await resetDb();
  await db.execute(sql`truncate imported_files`);
  vi.resetAllMocks();
  root = await mkdtemp(join(tmpdir(), "zoom-"));
  setEnv({ DATA_DIR: await mkdtemp(join(tmpdir(), "data-")) });
  await db.insert(users).values({ email: "a@localhost.test", passwordHash: "x", role: "admin" });
  // İlk tarama yalnız başlangıç anını kaydeder.
  await importRecordings(root, start);
});

test("yeni kaydı bir kez, ses dosyasından alır", async () => {
  await file("Toplanti A/video1.mp4", start + MIN);
  await file("Toplanti A/audio1.m4a", start + MIN);
  expect(await importRecordings(root, start + 5 * MIN)).toBe(1);
  expect(await importRecordings(root, start + 6 * MIN)).toBe(0);
  expect(await titles()).toEqual(["Toplanti A"]);
  expect(enqueue).toHaveBeenCalledTimes(1);
  const [meeting] = await db.select().from(meetings);
  expect(meeting.audioPath).toMatch(/uploads\/.+\.m4a$/);
});

test("izlemeden önceki, henüz yazılan ve dönüştürülen kayıtları almaz", async () => {
  await file("Eski/audio1.m4a", start - MIN);
  await file("Taze/audio1.m4a", start + 5 * MIN - 1000);
  await file("Donusuyor/audio1.m4a", start + MIN);
  await file("Donusuyor/double_click_to_convert_01.zoom", start + MIN);
  expect(await importRecordings(root, start + 5 * MIN)).toBe(0);
});

test("mac kaydı sürerken zoom kaydını bekletir, bitince yalnız mac kaydını alır", async () => {
  await file("Mac kayitlari/10.00/.kaydediliyor", start + MIN);
  await file("Zoom/audio1.m4a", start + 2 * MIN);
  expect(await importRecordings(root, start + 8 * MIN)).toBe(0);

  const { rm } = await import("node:fs/promises");
  await rm(join(root, "Mac kayitlari/10.00/.kaydediliyor"));
  const range = JSON.stringify({ start: (start + MIN) / 1000, end: (start + 3 * MIN) / 1000 });
  await file("Mac kayitlari/10.00/aralik.json", start + 3 * MIN, range);
  await file("Mac kayitlari/10.00/ses.m4a", start + 3 * MIN);
  expect(await importRecordings(root, start + 10 * MIN)).toBe(1);
  expect(await titles()).toEqual(["10.00"]);
});

test("bozuk aralik.json diğer kayıtların alınmasını engellemez", async () => {
  await file("Mac kayitlari/bozuk/aralik.json", start + MIN, "{yarim");
  await file("Toplanti B/audio1.m4a", start + MIN);
  expect(await importRecordings(root, start + 5 * MIN)).toBe(1);
  expect(await titles()).toEqual(["Toplanti B"]);
});
