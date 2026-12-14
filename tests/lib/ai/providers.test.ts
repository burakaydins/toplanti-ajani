import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";
import { createGemini } from "@/lib/ai/gemini";
import { getTranscriptionProvider } from "@/lib/ai/router";
import { QuotaError } from "@/lib/ai/errors";
import { env } from "@/lib/env";
import { resetDb } from "../../helpers/db";
import { setEnv } from "../../helpers/fakes";

beforeEach(async () => {
  await resetDb();
  setEnv({});
});
afterEach(() => vi.unstubAllGlobals());

test("gemini düşünme token'larını çıktıya sayar", async () => {
  const client = {
    models: {
      generateContent: vi.fn(async () => ({
        text: "tamam",
        usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, thoughtsTokenCount: 30 },
      })),
    },
  };
  const gemini = createGemini(env(), client);
  const result = await gemini.complete({ system: "s", messages: [{ role: "user", content: "u" }] });
  expect(result).toMatchObject({ text: "tamam", inputTokens: 100, outputTokens: 50 });
  expect(gemini.estimateCostUsd(1_000_000, 1_000_000)).toBeCloseTo(5);
});

test("groq transkripti segmentlere çevirir ve ses süresini kaydeder", async () => {
  const dir = await mkdtemp(join(tmpdir(), "t-"));
  await writeFile(join(dir, "a.mp3"), "x");
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ segments: [{ start: 0, end: 2.5, text: " Merhaba " }] })),
    ),
  );
  const provider = await getTranscriptionProvider(3, null);
  expect(await provider.transcribe(join(dir, "a.mp3"), "tr")).toEqual([
    { speaker: null, start: 0, end: 2.5, text: "Merhaba" },
  ]);
  const [usage] = await db.select().from(llmUsage);
  expect(usage).toMatchObject({ kind: "transcription", audioSeconds: 3, costUsd: 0 });
});

test("groq saatlik ses sınırı aşılacaksa bekletir", async () => {
  await db
    .insert(llmUsage)
    .values({ provider: "groq", model: "w", kind: "transcription", audioSeconds: 7000 });
  await expect(getTranscriptionProvider(600, null)).rejects.toThrow(QuotaError);
});
