import { readFile } from "node:fs/promises";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { Env } from "@/lib/env";
import { BillingError, QuotaError } from "./errors";
import type { LLMProvider, LLMRequest } from "./types";

/** Düşünme dahil çıktı tavanı; bütçe tahmini de bunu kullanır. */
export const GEMINI_MAX_OUTPUT = 16_000;

type Client = { models: { generateContent(req: never): Promise<unknown> } };
type Reply = {
  text?: string;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
};

async function call(env: Env, client: Client | undefined, request: object) {
  if (!env.GEMINI_API_KEY || !env.GEMINI_MODEL) {
    throw new Error("GEMINI_API_KEY ve GEMINI_MODEL tanımlı olmalı.");
  }
  const sdk = client ?? (new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) as unknown as Client);
  try {
    const reply = (await sdk.models.generateContent({
      model: env.GEMINI_MODEL,
      ...request,
    } as never)) as Reply;
    const usage = reply.usageMetadata ?? {};
    return {
      text: reply.text ?? "",
      inputTokens: usage.promptTokenCount ?? 0,
      // Düşünme token'ları da çıktı fiyatından faturalanır.
      outputTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
    };
  } catch (error) {
    const { status } = error as { status?: number };
    // Ön ödemeli hesapta bakiye bitince 402 döner.
    if (status === 402) throw new BillingError((error as Error).message);
    if (status === 429) {
      const { message } = error as Error;
      if (/credit|billing|prepay/i.test(message)) throw new BillingError(message);
      throw new QuotaError("Gemini kotası dolu", 600);
    }
    throw error;
  }
}

export function geminiCost(env: Env, inputTokens: number, outputTokens: number) {
  return (
    (inputTokens * (env.GEMINI_PRICE_INPUT_PER_1M ?? 0) +
      outputTokens * (env.GEMINI_PRICE_OUTPUT_PER_1M ?? 0)) /
    1_000_000
  );
}

export function createGemini(env: Env, client?: Client): LLMProvider {
  return {
    name: "gemini",
    model: env.GEMINI_MODEL ?? "",
    limits: { maxContextTokens: 200_000 },
    estimateCostUsd: (i, o) => geminiCost(env, i, o),
    complete: (req: LLMRequest) =>
      call(env, client, {
        contents: req.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        config: {
          systemInstruction: req.system,
          maxOutputTokens: GEMINI_MAX_OUTPUT,
          ...(req.schema ? { responseMimeType: "application/json" } : {}),
        },
      }),
  };
}

// Gemini bazen saniye yerine "01:05" ya da "1:02:00" yazar.
const seconds = z.union([
  z.number(),
  z
    .string()
    .regex(/^\d+(:\d{1,2}){0,2}(\.\d+)?$/)
    .transform((t) => t.split(":").reduce((sum, part) => sum * 60 + Number(part), 0)),
]);

const audioSegments = z.array(
  z.object({
    speaker: z.string().nullable().default(null),
    start: seconds,
    end: seconds,
    text: z.string(),
  }),
);

export async function geminiTranscribe(env: Env, audioPath: string, client?: Client) {
  const data = (await readFile(audioPath)).toString("base64");
  const reply = await call(env, client, {
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: "audio/mp3", data } },
          {
            text: 'Bu Türkçe kaydı yazıya dök. Yalnızca JSON dizi döndür: [{"speaker": "Konuşmacı 1" ya da null, "start": saniye, "end": saniye, "text": "..."}]. Duymadığın hiçbir şeyi ekleme.',
          },
        ],
      },
    ],
    config: { responseMimeType: "application/json", maxOutputTokens: GEMINI_MAX_OUTPUT },
  });
  return { ...reply, segments: () => audioSegments.parse(JSON.parse(reply.text)) };
}
