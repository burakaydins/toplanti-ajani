import { and, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";

const BILLING_TZ = "America/Los_Angeles";

function pacificMidnight(year: number, month0: number): Date {
  const probe = new Date(Date.UTC(year, month0, 1, 8));
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: BILLING_TZ,
      hour: "numeric",
      hourCycle: "h23",
    }).format(probe),
  );
  return new Date(probe.getTime() - hour * 3600_000);
}

/** Google Cloud faturalandırması ve aylık kredi Pasifik saatine göre sıfırlanır. */
export function billingMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BILLING_TZ,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")!.value;
  const month = parts.find((p) => p.type === "month")!.value;
  return {
    key: `${year}-${month}`,
    start: pacificMidnight(Number(year), Number(month) - 1),
    end: pacificMidnight(Number(year), Number(month)),
  };
}

async function monthSum(column: ReturnType<typeof sql>, now: Date) {
  const { start, end } = billingMonth(now);
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${column}), 0)` })
    .from(llmUsage)
    .where(and(gte(llmUsage.createdAt, start), lt(llmUsage.createdAt, end)));
  return Number(row.total);
}

export const monthSpendUsd = (now = new Date()) => monthSum(sql`${llmUsage.costUsd}`, now);
export const monthSearches = (now = new Date()) => monthSum(sql`${llmUsage.searches}`, now);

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
