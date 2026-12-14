import { z } from "zod";

const text = z.string().optional();
const num = z.coerce.number().nonnegative().optional();
const mode = <const T extends [string, ...string[]]>(
  name: string,
  values: T,
  fallback: T[number],
) =>
  z
    .enum(values, { error: (i) => `${name}=${String(i.input)} Faz 1'de desteklenmiyor` })
    .default(fallback as never);

const schema = z.object({
  APP_BASE_URL: z.string().default("http://localhost:3000"),
  AUTH_SECRET: text,
  DATABASE_URL: z.string({ error: "DATABASE_URL tanımlı olmalı" }),
  DATA_DIR: z.string().default("/data"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(2048),
  ADMIN_EMAIL: text,
  ADMIN_PASSWORD: text,
  BOT_NAME: z.string().default("Toplantı Asistanı"),
  RETENTION_DAYS: z.coerce.number().int().positive().default(90),
  LLM_MODE: mode("LLM_MODE", ["gemini", "free"], "gemini"),
  FALLBACK_MODE: mode("FALLBACK_MODE", ["gemini", "free"], "free"),
  TRANSCRIPTION_MODE: mode("TRANSCRIPTION_MODE", ["groq", "gemini"], "groq"),
  MONTHLY_BUDGET_USD: z.coerce.number().nonnegative().default(9),
  ZOOM_WATCH_DIR: text,
  GEMINI_API_KEY: text,
  GEMINI_MODEL: text,
  GEMINI_PRICE_INPUT_PER_1M: num,
  GEMINI_PRICE_OUTPUT_PER_1M: num,
  GEMINI_SEARCH_PRICE_PER_1000: num,
  GEMINI_SEARCH_FREE_PER_MONTH: z.coerce.number().int().nonnegative().default(0),
  GROQ_API_KEY: text,
  GROQ_LLM_MODEL: z.string().default("openai/gpt-oss-120b"),
  SMTP_HOST: text,
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: text,
  SMTP_PASS: text,
  SMTP_FROM: text,
});

export type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  // Boş bırakılan satırlar "tanımsız" sayılır.
  const filled = Object.fromEntries(Object.entries(source).filter(([, v]) => v?.trim()));
  const result = schema.safeParse(filled);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`Ayar hatası:\n${lines.join("\n")}`);
  }
  return result.data;
}

let cached: Env | undefined;
export function env(): Env {
  return (cached ??= parseEnv(process.env));
}
export function resetEnvCache() {
  cached = undefined;
}
