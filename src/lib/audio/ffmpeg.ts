import { execFile } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
export const CHUNK_SECONDS = 600;

export class AudioError extends Error {}

export async function probeDuration(path: string): Promise<number> {
  try {
    const { stdout } = await run("ffprobe", [
      ..."-v error -select_streams a:0 -show_entries stream=codec_type:format=duration -of json".split(
        " ",
      ),
      path,
    ]);
    const info = JSON.parse(stdout) as { streams?: unknown[]; format?: { duration?: string } };
    const duration = Number(info.format?.duration);
    if (!info.streams?.length || !duration) throw new AudioError("Ses bulunamadı");
    return duration;
  } catch (error) {
    if (error instanceof AudioError) throw error;
    throw new AudioError("Ses bulunamadı: dosya bozuk ya da desteklenmiyor");
  }
}

export const listChunks = async (dir: string) =>
  (await readdir(dir))
    .filter((f) => f.endsWith(".mp3"))
    .sort()
    .map((f) => join(dir, f));

/** Sessiz kayıt gönderilirse model konuşma uydurur; bu yüzden önce ses düzeyine bakılır. */
async function assertAudible(input: string) {
  const { stderr } = await run(
    "ffmpeg",
    ["-hide_banner", "-nostats", "-i", input, "-vn", "-af", "volumedetect", "-f", "null", "-"],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(stderr)?.[1]);
  if (peak < -50) throw new AudioError("Ses bulunamadı: kayıt sessiz");
}

export async function extractAudio(input: string, outDir: string) {
  const durationSec = await probeDuration(input);
  await assertAudible(input);
  await mkdir(outDir, { recursive: true });
  await run(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-i",
      input,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-b:a",
      "32k",
      "-f",
      "segment",
      "-segment_time",
      String(CHUNK_SECONDS),
      join(outDir, "chunk_%03d.mp3"),
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  return { chunks: await listChunks(outDir), durationSec };
}
