import { z, type ZodType } from "zod";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { groqAudioSeconds, groqTokensLastDay, monthSpendUsd, recordUsage } from "./budget";
import { QuotaError } from "./errors";
import { createGemini, geminiCost, geminiTranscribe } from "./gemini";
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
type Picked = { provider: LLMProvider; fallbackReason?: "budget" | "no_price" };

let limiter = new RateLimiter(8000);
export function resetLimiters() {
  limiter = new RateLimiter(8000);
}

async function geminiBlock(est: Estimate): Promise<"budget" | "no_price" | null> {
  const e = env();
  if (!e.GEMINI_PRICE_INPUT_PER_1M || !e.GEMINI_PRICE_OUTPUT_PER_1M) return "no_price";
  const cost = geminiCost(e, est.inputTokens, est.outputTokens);
  return (await monthSpendUsd()) + cost > e.MONTHLY_BUDGET_USD ? "budget" : null;
}

export async function pickProvider(est: Estimate): Promise<Picked> {
  const e = env();
  if ((await getSettings()).llmMode === "free") return { provider: createGroq(e) };
  const blocked = await geminiBlock(est);
  if (!blocked) return { provider: createGemini(e) };
  if (e.FALLBACK_MODE === "free") return { provider: createGroq(e), fallbackReason: blocked };
  throw new QuotaError(
    blocked === "budget" ? "Aylık bütçe doldu" : "Gemini fiyatları .env'de tanımlı değil",
    6 * 3600,
  );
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
    const { provider } = await pickProvider({ inputTokens, outputTokens: 4000 });
    if (provider.name === "groq") {
      const total = inputTokens + 2000;
      if ((await groqTokensLastDay()) + total > provider.limits.tokensPerDay!) {
        throw new QuotaError("Groq günlük token sınırı doldu", 3600);
      }
      await limiter.acquire(total);
    }

    const result = await provider.complete({ system, messages, schema: o.schema });
    await recordUsage({
      meetingId: o.meetingId,
      provider: provider.name,
      model: provider.model,
      kind: o.kind,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      costUsd: provider.estimateCostUsd(result.inputTokens, result.outputTokens),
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

  if (e.TRANSCRIPTION_MODE === "gemini") {
    // Ses saniyede yaklaşık 32 giriş, konuşma 5 çıkış token'ı tutar.
    if (!(await geminiBlock({ inputTokens: seconds * 32, outputTokens: seconds * 5 }))) {
      return {
        name: "gemini",
        async transcribe(path) {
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
        },
      };
    }
  }

  if ((await groqAudioSeconds(3600)) + seconds > 7200) {
    throw new QuotaError("Groq saatlik ses sınırı doldu", 3600);
  }
  if ((await groqAudioSeconds(86_400)) + seconds > 28_800) {
    throw new QuotaError("Groq günlük ses sınırı doldu", 6 * 3600);
  }
  return {
    name: "groq",
    async transcribe(path) {
      const segments = await groqTranscribe(e, path);
      await recordUsage({ ...row, provider: "groq", model: "whisper-large-v3" });
      return segments;
    },
  };
}
