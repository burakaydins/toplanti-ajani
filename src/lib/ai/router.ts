import { z, type ZodType } from "zod";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import {
  groqAudioSeconds,
  groqTokensLastDay,
  monthSearches,
  monthSpendUsd,
  recordUsage,
} from "./budget";
import { BillingError, QuotaError } from "./errors";
import {
  createGemini,
  GEMINI_MAX_OUTPUT,
  geminiCost,
  geminiSearch,
  geminiTranscribe,
} from "./gemini";
import { createGroq, groqTranscribe } from "./groq";
import { RateLimiter } from "./rate-limit";
import {
  estimateTokens,
  type LLMProvider,
  type LLMResult,
  type Msg,
  type TranscriptionProvider,
} from "./types";

type Estimate = { inputTokens: number; outputTokens: number };
type Reason = "budget" | "no_price" | "no_credit";
type Picked = { provider: LLMProvider; fallbackReason?: Reason };

let limiter = new RateLimiter(8000);
let noCreditUntil = 0;
export function resetLimiters() {
  limiter = new RateLimiter(8000);
  noCreditUntil = 0;
}

// Aynı anda iki çağrı aynı kalan bütçeyi göremesin: kontrol, çağrı ve kayıt sırayla yapılır.
let queue: Promise<unknown> = Promise.resolve();
function withBudgetLock<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => {});
  return next;
}

async function geminiBlock(est: Estimate): Promise<Reason | null> {
  if (Date.now() < noCreditUntil) return "no_credit";
  const e = env();
  if (!e.GEMINI_PRICE_INPUT_PER_1M || !e.GEMINI_PRICE_OUTPUT_PER_1M) return "no_price";
  const cost = geminiCost(e, est.inputTokens, Math.max(est.outputTokens, GEMINI_MAX_OUTPUT));
  return (await monthSpendUsd()) + cost > e.MONTHLY_BUDGET_USD ? "budget" : null;
}

export async function pickProvider(est: Estimate): Promise<Picked> {
  const e = env();
  if ((await getSettings()).llmMode === "free") return { provider: createGroq(e) };
  const blocked = await geminiBlock(est);
  if (!blocked) return { provider: createGemini(e) };
  if (e.FALLBACK_MODE === "free" && e.GROQ_API_KEY)
    return { provider: createGroq(e), fallbackReason: blocked };
  const messages: Record<Reason, string> = {
    budget: "Aylık bütçe doldu",
    no_price: "Gemini fiyatları .env'de tanımlı değil",
    no_credit: "Gemini kredisi/faturalandırması kullanılamıyor",
  };
  throw new QuotaError(messages[blocked], 6 * 3600);
}

export async function runLLM<T>(o: {
  kind: "analysis" | "task";
  meetingId: string | null;
  system: string;
  messages: Msg[];
  schema?: ZodType<T>;
}): Promise<LLMResult<T>> {
  const system = o.schema
    ? `${o.system}\n\nYalnızca şu JSON şemasına uyan tek bir JSON nesnesi döndür:\n${JSON.stringify(z.toJSONSchema(o.schema))}`
    : o.system;
  let messages = o.messages;

  for (let attempt = 1; ; attempt++) {
    const inputTokens = estimateTokens(system + messages.map((m) => m.content).join(""));
    const call = () =>
      withBudgetLock(async () => {
        const { provider } = await pickProvider({ inputTokens, outputTokens: 4000 });
        if (provider.name === "groq") {
          const total = inputTokens + 2000;
          if ((await groqTokensLastDay()) + total > provider.limits.tokensPerDay!) {
            throw new QuotaError("Groq günlük token sınırı doldu", 3600);
          }
          await limiter.acquire(total);
        }
        const reply = await provider.complete({ system, messages, schema: o.schema });
        await recordUsage({
          meetingId: o.meetingId,
          provider: provider.name,
          model: provider.model,
          kind: o.kind,
          inputTokens: reply.inputTokens,
          outputTokens: reply.outputTokens,
          costUsd: provider.estimateCostUsd(reply.inputTokens, reply.outputTokens),
        });
        return reply;
      });
    const result = await call().catch((error) => {
      if (!(error instanceof BillingError)) throw error;
      noCreditUntil = Date.now() + 3600_000;
      return call();
    });
    if (!o.schema) return result as LLMResult<T>;

    let problem: string;
    try {
      const parsed = o.schema.safeParse(JSON.parse(result.text));
      if (parsed.success) return { ...result, data: parsed.data };
      problem = z.prettifyError(parsed.error);
    } catch {
      problem = "Geçerli JSON değil.";
    }
    if (attempt === 2) throw new Error(`Model yanıtı şemaya uymadı: ${problem}`);
    messages = [
      ...o.messages,
      { role: "assistant", content: result.text },
      { role: "user", content: `Yanıt şemaya uymadı: ${problem}\nDüzeltip yalnızca JSON döndür.` },
    ];
  }
}

export async function getTranscriptionProvider(
  audioSeconds: number,
  meetingId: string | null,
): Promise<TranscriptionProvider> {
  const e = env();
  const seconds = Math.ceil(audioSeconds);
  const row = { meetingId, kind: "transcription" as const, audioSeconds: seconds };

  const assertGroqAudio = async () => {
    if ((await groqAudioSeconds(3600)) + seconds > 7200) {
      throw new QuotaError("Groq saatlik ses sınırı doldu", 3600);
    }
    if ((await groqAudioSeconds(86_400)) + seconds > 28_800) {
      throw new QuotaError("Groq günlük ses sınırı doldu", 6 * 3600);
    }
  };
  const viaGroq = async (path: string) => {
    const segments = await groqTranscribe(e, path);
    await recordUsage({ ...row, provider: "groq", model: "whisper-large-v3" });
    return segments;
  };
  // Ses saniyede yaklaşık 32 giriş token'ı tutar.
  const estimate = { inputTokens: seconds * 32, outputTokens: seconds * 5 };

  if (e.TRANSCRIPTION_MODE === "gemini" && !(await geminiBlock(estimate))) {
    return {
      name: "gemini",
      transcribe: (path) =>
        withBudgetLock(async () => {
          if (await geminiBlock(estimate)) {
            await assertGroqAudio();
            return viaGroq(path);
          }
          try {
            const reply = await geminiTranscribe(e, path);
            await recordUsage({
              ...row,
              provider: "gemini",
              model: e.GEMINI_MODEL!,
              inputTokens: reply.inputTokens,
              outputTokens: reply.outputTokens,
              costUsd: geminiCost(e, reply.inputTokens, reply.outputTokens),
            });
            return reply.segments();
          } catch (error) {
            if (!(error instanceof BillingError)) throw error;
            noCreditUntil = Date.now() + 3600_000;
            await assertGroqAudio();
            return viaGroq(path);
          }
        }),
    };
  }

  await assertGroqAudio();
  return { name: "groq", transcribe: viaGroq };
}

/** Tek araştırmada en çok bu kadar arama yapılacağını varsayar; yalnız bütçe tahmini için. */
const SEARCH_ESTIMATE = 10;

/** Web aramalı yanıt. Yedek sağlayıcının araması olmadığı için yalnız Gemini ile çalışır. */
export function runSearch(o: { meetingId: string; system: string; question: string }) {
  return withBudgetLock(async () => {
    const e = env();
    if ((await getSettings()).llmMode === "free") {
      throw new Error("Araştırma için Ayarlar'da analiz sağlayıcısı Gemini olmalı.");
    }
    const price = e.GEMINI_SEARCH_PRICE_PER_1000;
    if (price === undefined) {
      throw new Error(".env dosyasında GEMINI_SEARCH_PRICE_PER_1000 tanımlı değil.");
    }
    const before = await monthSearches();
    const searchCost = (count: number) => {
      const paid = (total: number) => Math.max(0, total - e.GEMINI_SEARCH_FREE_PER_MONTH);
      return ((paid(before + count) - paid(before)) * price) / 1000;
    };
    const inputTokens = estimateTokens(o.system + o.question);
    const blocked = await geminiBlock({ inputTokens, outputTokens: GEMINI_MAX_OUTPUT });
    const worst = geminiCost(e, inputTokens, GEMINI_MAX_OUTPUT) + searchCost(SEARCH_ESTIMATE);
    if (blocked === "no_price") throw new Error("Gemini fiyatları .env'de tanımlı değil.");
    if (blocked === "no_credit") throw new Error("Gemini kredisi kullanılamıyor.");
    if (blocked || (await monthSpendUsd()) + worst > e.MONTHLY_BUDGET_USD) {
      throw new Error("Aylık bütçe doldu; araştırma yapılmadı.");
    }
    try {
      const reply = await geminiSearch(e, o.system, o.question);
      await recordUsage({
        meetingId: o.meetingId,
        provider: "gemini",
        model: e.GEMINI_MODEL!,
        kind: "task",
        inputTokens: reply.inputTokens,
        outputTokens: reply.outputTokens,
        searches: reply.searches,
        costUsd: geminiCost(e, reply.inputTokens, reply.outputTokens) + searchCost(reply.searches),
      });
      return reply;
    } catch (error) {
      if (error instanceof BillingError) noCreditUntil = Date.now() + 3600_000;
      throw error;
    }
  });
}
