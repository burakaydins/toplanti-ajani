import { and, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";

export async function monthSpendUsd(now = new Date()): Promise<number> {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${llmUsage.costUsd}), 0)` })
    .from(llmUsage)
    .where(and(gte(llmUsage.createdAt, start), lt(llmUsage.createdAt, end)));
  return Number(row.total);
}

export async function recordUsage(row: typeof llmUsage.$inferInsert) {
  await db.insert(llmUsage).values(row);
}

async function groqSum(column: ReturnType<typeof sql>, seconds: number) {
  const since = new Date(Date.now() - seconds * 1000);
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${column}), 0)` })
    .from(llmUsage)
    .where(and(eq(llmUsage.provider, "groq"), gte(llmUsage.createdAt, since)));
  return Number(row.total);
}

export const groqTokensLastDay = () =>
  groqSum(sql`${llmUsage.inputTokens} + ${llmUsage.outputTokens}`, 86_400);
export const groqAudioSeconds = (windowSec: number) =>
  groqSum(sql`${llmUsage.audioSeconds}`, windowSec);
