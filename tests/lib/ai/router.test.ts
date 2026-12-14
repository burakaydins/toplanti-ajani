import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";
import { billingMonth, monthSpendUsd } from "@/lib/ai/budget";
import { QuotaError } from "@/lib/ai/errors";
import { RateLimiter } from "@/lib/ai/rate-limit";
import { pickProvider, resetLimiters, runLLM } from "@/lib/ai/router";
import { resetDb } from "../../helpers/db";
import { groqReply, setEnv } from "../../helpers/fakes";

const spend = (costUsd: number, createdAt = new Date()) =>
  db
    .insert(llmUsage)
    .values({ provider: "gemini", model: "m", kind: "analysis", costUsd, createdAt });
const ask = () => ({
  kind: "analysis" as const,
  meetingId: null,
  system: "s",
  messages: [{ role: "user" as const, content: "merhaba" }],
  schema: z.object({ ok: z.boolean() }),
});

beforeEach(async () => {
  await resetDb();
  resetLimiters();
  setEnv({});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("bütçe aşılacaksa ücretsiz moda düşer", async () => {
  await spend(8.99);
  const picked = await pickProvider({ inputTokens: 20_000, outputTokens: 0 });
  expect(picked.provider.name).toBe("groq");
  expect(picked.fallbackReason).toBe("budget");
});

test("bütçe içinde gemini kullanır", async () => {
  const picked = await pickProvider({ inputTokens: 1000, outputTokens: 1000 });
  expect(picked.provider.name).toBe("gemini");
  expect(picked.fallbackReason).toBeUndefined();
});

test.each(["", "0"])("fiyat '%s' ise bütçesiz çalışmaz", async (price) => {
  setEnv({ GEMINI_PRICE_INPUT_PER_1M: price, GEMINI_PRICE_OUTPUT_PER_1M: price });
  const picked = await pickProvider({ inputTokens: 1, outputTokens: 1 });
  expect(picked.provider.name).toBe("groq");
  expect(picked.fallbackReason).toBe("no_price");
});

test("yedek de gemini ise bütçe yine delinmez", async () => {
  setEnv({ FALLBACK_MODE: "gemini" });
  await spend(9);
  await expect(pickProvider({ inputTokens: 1000, outputTokens: 0 })).rejects.toThrow(QuotaError);
});

test("Groq anahtarı yoksa bütçe dolunca yedeğe geçmez, bekler", async () => {
  setEnv({ FALLBACK_MODE: "free", GROQ_API_KEY: "" });
  await spend(9);
  await expect(pickProvider({ inputTokens: 1000, outputTokens: 0 })).rejects.toThrow(
    "Aylık bütçe doldu",
  );
});

test("geçen ayın harcaması Pasifik saatine göre sayılmaz", async () => {
  // 1 Aralık 07:30 UTC, Pasifik saatinde hâlâ 30 Kasım 23:30 PST'dir.
  await spend(5, new Date("2026-12-01T07:30:00Z"));
  await spend(1, new Date("2026-12-01T08:00:00Z"));
  expect(await monthSpendUsd(new Date("2026-12-14T00:00:00Z"))).toBeCloseTo(1);
  // Yaz saatinde (PDT = UTC-7) ay sınırı 07:00 UTC olur.
  expect(billingMonth(new Date("2026-07-01T06:59:59Z")).key).toBe("2026-06");
  expect(billingMonth(new Date("2026-07-01T07:00:00Z")).key).toBe("2026-07");
});

test("429 yanıtı bekleme süresiyle QuotaError olur", async () => {
  setEnv({ LLM_MODE: "free" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("limit", { status: 429, headers: { "retry-after": "30" } })),
  );
  await expect(runLLM(ask())).rejects.toMatchObject({ retryAfterSec: 30 });
});

test("groq günlük token sınırı dolunca istek göndermez", async () => {
  setEnv({ LLM_MODE: "free" });
  await db
    .insert(llmUsage)
    .values({ provider: "groq", model: "m", kind: "analysis", inputTokens: 200_000 });
  const fetchFn = vi.fn();
  vi.stubGlobal("fetch", fetchFn);
  await expect(runLLM(ask())).rejects.toThrow(QuotaError);
  expect(fetchFn).not.toHaveBeenCalled();
});

test("geçersiz çıktıyı bir kez yeniden dener ve iki çağrıyı da kaydeder", async () => {
  setEnv({ LLM_MODE: "free" });
  const replies = [groqReply("bozuk"), groqReply('{"ok":true}')];
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => replies.shift()!),
  );
  expect((await runLLM(ask())).data).toEqual({ ok: true });
  expect(await db.select().from(llmUsage)).toHaveLength(2);
});

test("iki kez geçersiz çıktıda hata verir", async () => {
  setEnv({ LLM_MODE: "free" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => groqReply('{"ok":"evet"}')),
  );
  await expect(runLLM(ask())).rejects.toThrow("şema");
});

test("sınırlayıcı dakikalık token sınırında bekler", async () => {
  vi.useFakeTimers();
  const limiter = new RateLimiter(8000);
  await limiter.acquire(6000);
  let passed = false;
  const second = limiter.acquire(3000).then(() => (passed = true));
  await vi.advanceTimersByTimeAsync(59_000);
  expect(passed).toBe(false);
  await vi.advanceTimersByTimeAsync(2_000);
  await second;
  expect(passed).toBe(true);
});
