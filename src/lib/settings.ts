import { z } from "zod";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { env } from "./env";

const schema = z.object({
  botName: z.string().trim().min(1).max(60),
  retentionDays: z.number().int().min(1).max(3650),
  llmMode: z.enum(["gemini", "free"]),
});
export type Settings = z.infer<typeof schema>;

const KEYS = { botName: "bot_name", retentionDays: "retention_days", llmMode: "llm_mode" } as const;

export async function getSettings(): Promise<Settings> {
  const e = env();
  const rows = new Map((await db.select().from(settings)).map((r) => [r.key, r.value]));
  const pick = <K extends keyof Settings>(key: K, fallback: Settings[K]) => {
    const parsed = schema.shape[key].safeParse(rows.get(KEYS[key]));
    return parsed.success ? (parsed.data as Settings[K]) : fallback;
  };
  return {
    botName: pick("botName", e.BOT_NAME),
    retentionDays: pick("retentionDays", e.RETENTION_DAYS),
    llmMode: pick("llmMode", e.LLM_MODE),
  };
}

export async function saveSettings(patch: Partial<Settings>) {
  const valid = schema.partial().parse(patch);
  for (const [key, value] of Object.entries(valid)) {
    await db
      .insert(settings)
      .values({ key: KEYS[key as keyof Settings], value })
      .onConflictDoUpdate({ target: settings.key, set: { value } });
  }
}
