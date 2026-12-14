import { resetEnvCache } from "@/lib/env";

export function setEnv(values: Record<string, string>) {
  Object.assign(process.env, {
    LLM_MODE: "gemini",
    FALLBACK_MODE: "free",
    TRANSCRIPTION_MODE: "groq",
    MONTHLY_BUDGET_USD: "9",
    GEMINI_API_KEY: "test-anahtar",
    GEMINI_MODEL: "gemini-test",
    GEMINI_PRICE_INPUT_PER_1M: "1",
    GEMINI_PRICE_OUTPUT_PER_1M: "4",
    GROQ_API_KEY: "test-anahtar",
    ...values,
  });
  resetEnvCache();
}

export const groqReply = (content: string, prompt = 10, completion = 5) =>
  new Response(
    JSON.stringify({
      choices: [{ message: { content } }],
      usage: { prompt_tokens: prompt, completion_tokens: completion },
    }),
    { status: 200 },
  );
