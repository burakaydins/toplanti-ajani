import { recordUsage } from "./budget";
import { pickProvider } from "./router";

export async function testConnection() {
  const { provider, fallbackReason } = await pickProvider({ inputTokens: 20, outputTokens: 500 });
  const result = await provider.complete({
    system: "Kısa yanıt ver.",
    messages: [{ role: "user", content: "Yalnızca 'tamam' yaz." }],
  });
  await recordUsage({
    meetingId: null,
    provider: provider.name,
    model: provider.model,
    kind: "task",
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    costUsd: provider.estimateCostUsd(result.inputTokens, result.outputTokens),
  });
  return { provider: provider.name, model: provider.model, fallbackReason: fallbackReason ?? null };
}
