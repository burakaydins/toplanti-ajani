import { randomUUID } from "node:crypto";
import { access, copyFile, mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { basename, extname, join, relative } from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { importedFiles, meetings, settings, users } from "@/db/schema";
import { env } from "@/lib/env";
import { enqueue } from "@/lib/queue/boss";

/** `kayit.sh` bu klasöre yazar. */
const MAC_DIR = "Mac kayitlari";
/** Dosya bu süredir değişmediyse yazımı bitmiş sayılır. */
const QUIET_MS = 2 * 60_000;
/** Zoom dönüştürmesi toplantıdan biraz sonra bitebilir. */
const OVERLAP_MS = 10 * 60_000;
/** Daha eski bir "kaydediliyor" işareti yarıda kalmış bir kayda aittir. */
const STALE_MS = 6 * 3600_000;

type Range = { from: number; to: number };

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

const entries = (dir: string) => readdir(dir, { withFileTypes: true }).catch(() => []);

const folders = async (dir: string) =>
  (await entries(dir)).filter((e) => e.isDirectory()).map((e) => join(dir, e.name));

/** Mac'te ses kaydedilen aralıklar; süren kaydın sonu açıktır. */
async function macRanges(root: string, now: number): Promise<Range[]> {
  const ranges: Range[] = [];
  for (const dir of await folders(join(root, MAC_DIR))) {
    const marker = await stat(join(dir, ".kaydediliyor")).catch(() => null);
    if (marker && now - marker.mtimeMs < STALE_MS) {
      ranges.push({ from: marker.mtimeMs, to: Infinity });
    }
    const saved = await readFile(join(dir, "aralik.json"), "utf8").catch(() => null);
    if (saved) {
      try {
        const { start, end } = JSON.parse(saved) as { start: number; end: number };
        if (Number.isFinite(start) && Number.isFinite(end)) {
          ranges.push({ from: start * 1000, to: end * 1000 + OVERLAP_MS });
        }
      } catch {
        // Bozuk aralık dosyası diğer kayıtların alınmasını durdurmasın.
      }
    }
  }
  return ranges;
}

/** Bir klasördeki kayıtlar: ses dosyası varsa o, yoksa video. */
async function recordingsIn(dir: string): Promise<string[]> {
  const names = (await entries(dir)).filter((e) => e.isFile()).map((e) => e.name);
  // Zoom dönüştürmeyi ya da kayıt aracı yazmayı henüz bitirmedi.
  if (names.some((n) => n === ".kaydediliyor" || /\.(zoom|tmp)$/i.test(n))) return [];
  for (const type of [[".m4a"], [".mp4"], [".mp3", ".wav"]]) {
    const found = names.filter((n) => type.includes(extname(n).toLowerCase()));
    if (found.length) return found.map((n) => join(dir, n));
  }
  return [];
}

async function watchingSince(now: number): Promise<number> {
  await db.insert(settings).values({ key: "watchingSince", value: now }).onConflictDoNothing();
  const [row] = await db.select().from(settings).where(eq(settings.key, "watchingSince"));
  return Number(row.value);
}

async function importFile(userId: string, path: string, key: string, title: string) {
  const [claimed] = await db
    .insert(importedFiles)
    .values({ path: key })
    .onConflictDoNothing()
    .returning();
  if (!claimed) return false;
  const uploads = join(env().DATA_DIR, "uploads");
  const copy = join(uploads, `${randomUUID()}${extname(path).toLowerCase()}`);
  try {
    await mkdir(uploads, { recursive: true });
    await copyFile(path, copy);
    const [meeting] = await db
      .insert(meetings)
      .values({ userId, source: "upload", title, audioPath: copy, status: "scheduled" })
      .returning();
    await enqueue("transcribe", { meetingId: meeting.id });
  } catch (error) {
    // Bir sonraki taramada yeniden denenir.
    await rm(copy, { force: true });
    await db.delete(importedFiles).where(eq(importedFiles.path, key));
    throw error;
  }
  return true;
}

/** İzlenen klasördeki yeni kayıtları toplantı olarak ekler. */
export async function importRecordings(root: string, now = Date.now()): Promise<number> {
  if (!(await exists(root))) return 0;
  const since = await watchingSince(now);
  const [admin] = await db.select().from(users).where(eq(users.role, "admin"));
  if (!admin) return 0;

  const mac = await macRanges(root, now);
  const macDirs = await folders(join(root, MAC_DIR));
  const zoomDirs = (await folders(root)).filter((dir) => basename(dir) !== MAC_DIR);
  let count = 0;
  for (const dir of [...macDirs, root, ...zoomDirs]) {
    const fromZoom = !macDirs.includes(dir);
    for (const path of await recordingsIn(dir)) {
      const info = await stat(path).catch(() => null);
      if (!info || info.mtimeMs < since || now - info.mtimeMs < QUIET_MS) continue;
      // Aynı toplantı iki kez işlenip iki kez ücretlenmesin.
      if (fromZoom && mac.some((r) => info.mtimeMs >= r.from && info.mtimeMs <= r.to)) continue;
      if (info.size === 0 || info.size > env().MAX_UPLOAD_MB * 1024 * 1024) continue;
      const title = dir === root ? basename(path, extname(path)) : basename(dir);
      if (await importFile(admin.id, path, relative(root, path), title)) count++;
    }
  }
  return count;
}
