import { groqAudioSeconds, groqTokensLastDay, monthSpendUsd } from "@/lib/ai/budget";
import { pickProvider } from "@/lib/ai/router";
import { requireUserId, Unauthorized } from "@/lib/auth";
import { env } from "@/lib/env";

export async function GET() {
  try {
    await requireUserId();
  } catch (error) {
    if (error instanceof Unauthorized)
      return Response.json({ error: error.message }, { status: 401 });
    throw error;
  }
  const activeProvider = await pickProvider({ inputTokens: 20_000, outputTokens: 4000 })
    .then((p) => p.provider.name)
    .catch(() => null);
  return Response.json({
    monthSpendUsd: await monthSpendUsd(),
    budgetUsd: env().MONTHLY_BUDGET_USD,
    activeProvider,
    groqTokensToday: await groqTokensLastDay(),
    audioSecondsToday: await groqAudioSeconds(86_400),
  });
}
