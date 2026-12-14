import type { ZodType } from "zod";
import type { Segment } from "@/db/schema";

export type Msg = { role: "user" | "assistant"; content: string };
export type LLMRequest = { system: string; messages: Msg[]; schema?: ZodType };
export type LLMResult<T = unknown> = {
  text: string;
  data?: T;
  inputTokens: number;
  outputTokens: number;
};

export interface LLMProvider {
  name: "gemini" | "groq";
  model: string;
  limits: { tokensPerMinute?: number; tokensPerDay?: number; maxContextTokens: number };
  estimateCostUsd(inputTokens: number, outputTokens: number): number;
  complete(req: LLMRequest): Promise<LLMResult>;
}

export interface TranscriptionProvider {
  name: "groq" | "gemini";
  transcribe(audioPath: string, lang: "tr"): Promise<Segment[]>;
}

export const estimateTokens = (text: string) => Math.ceil(text.length / 3);
