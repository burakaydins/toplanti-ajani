import { beforeEach, expect, test } from "vitest";
import { pickProvider } from "@/lib/ai/router";
import { getSettings, saveSettings } from "@/lib/settings";
import { resetDb } from "../helpers/db";
import { setEnv } from "../helpers/fakes";

beforeEach(async () => {
  await resetDb();
  setEnv({ BOT_NAME: "Robo" });
});

test("tablodaki ayar .env değerini ezer ve yönlendirici onu kullanır", async () => {
  expect(await getSettings()).toEqual({ botName: "Robo", retentionDays: 90, llmMode: "gemini" });
  await saveSettings({ llmMode: "free", retentionDays: 30 });
  expect(await getSettings()).toEqual({ botName: "Robo", retentionDays: 30, llmMode: "free" });
  expect((await pickProvider({ inputTokens: 1, outputTokens: 1 })).provider.name).toBe("groq");
});

test("geçersiz ayar kaydedilmez", async () => {
  await expect(saveSettings({ retentionDays: 0 })).rejects.toThrow();
});
