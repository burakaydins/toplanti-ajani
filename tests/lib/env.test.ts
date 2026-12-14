import { describe, expect, test } from "vitest";
import { parseEnv } from "@/lib/env";

const base = { DATABASE_URL: "postgres://x@localhost/x" };

describe("parseEnv", () => {
  test("boş değerlerde varsayılanları kullanır", () => {
    const env = parseEnv({ ...base, MONTHLY_BUDGET_USD: "", RETENTION_DAYS: "" });
    expect(env.MONTHLY_BUDGET_USD).toBe(9);
    expect(env.RETENTION_DAYS).toBe(90);
    expect(env.MAX_UPLOAD_MB).toBe(2048);
    expect(env.GEMINI_PRICE_INPUT_PER_1M).toBeUndefined();
  });

  test("desteklenmeyen modu açık hatayla reddeder", () => {
    expect(() => parseEnv({ ...base, LLM_MODE: "local" })).toThrow("Faz 1'de desteklenmiyor");
    expect(() => parseEnv({ ...base, TRANSCRIPTION_MODE: "local" })).toThrow(
      "Faz 1'de desteklenmiyor",
    );
  });

  test("eksik zorunlu alanın adını söyler", () => {
    expect(() => parseEnv({})).toThrow("DATABASE_URL");
  });
});
