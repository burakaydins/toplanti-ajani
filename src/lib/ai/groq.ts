import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { z } from "zod";
import type { Segment } from "@/db/schema";
import type { Env } from "@/lib/env";
import { QuotaError } from "./errors";
import type { LLMProvider, LLMRequest } from "./types";

const BASE = "https://api.groq.com/openai/v1";

async function post(env: Env, path: string, init: RequestInit) {
  if (!env.GROQ_API_KEY) throw new Error("GROQ_API_KEY tanımlı olmalı.");
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    ...init,
    headers: { ...init.headers, authorization: `Bearer ${env.GROQ_API_KEY}` },
  });
  if (response.status === 429) {
    throw new QuotaError("Groq kotası dolu", Number(response.headers.get("retry-after")) || 60);
  }
  if (!response.ok) {
    throw new Error(`Groq hatası ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  return response.json();
}

const chat = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }),
});

export function createGroq(env: Env): LLMProvider {
  return {
    name: "groq",
    model: env.GROQ_LLM_MODEL,
    limits: { tokensPerMinute: 8000, tokensPerDay: 200_000, maxContextTokens: 8000 },
    estimateCostUsd: () => 0,
    async complete(req: LLMRequest) {
      const body = chat.parse(
        await post(env, "/chat/completions", {
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            model: env.GROQ_LLM_MODEL,
            messages: [{ role: "system", content: req.system }, ...req.messages],
            ...(req.schema ? { response_format: { type: "json_object" } } : {}),
          }),
        }),
      );
      return {
        text: body.choices[0].message.content ?? "",
        inputTokens: body.usage.prompt_tokens,
        outputTokens: body.usage.completion_tokens,
      };
    },
  };
}

const transcription = z.object({
  segments: z.array(
    z.object({
      start: z.number(),
      end: z.number(),
      text: z.string(),
      no_speech_prob: z.number().default(0),
      avg_logprob: z.number().default(0),
    }),
  ),
});

export async function groqTranscribe(env: Env, audioPath: string): Promise<Segment[]> {
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(await readFile(audioPath))]), basename(audioPath));
  form.set("model", "whisper-large-v3");
  form.set("language", "tr");
  form.set("response_format", "verbose_json");
  const body = transcription.parse(await post(env, "/audio/transcriptions", { body: form }));
  return (
    body.segments
      // Sessiz yerlerde uydurulan cümleler.
      .filter((s) => !(s.no_speech_prob > 0.6 && s.avg_logprob < -1))
      .map((s) => ({ speaker: null, start: s.start, end: s.end, text: s.text.trim() }))
      .filter((s) => s.text)
  );
}
