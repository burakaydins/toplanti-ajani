import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks, meetingNotes, transcripts, type Segment } from "@/db/schema";
import { pickProvider, runLLM } from "@/lib/ai/router";
import { estimateTokens } from "@/lib/ai/types";
import { getSettings } from "@/lib/settings";
import { CHUNK_SUMMARY } from "@/lib/prompts/chunk-summary";
import { DETECT_TASKS } from "@/lib/prompts/detect-tasks";
import { MERGE_NOTES } from "@/lib/prompts/merge-notes";
import { chunkSegments, formatSegment } from "./chunk";
import { NotesSchema, PartSchema, TasksSchema, type DetectedTask, type Notes } from "./schema";
import { speakerStats } from "./stats";
import { findTriggers } from "./triggers";

const GROQ_CHUNK_TOKENS = 5000;
const block = (segments: Segment[]) =>
  `<transkript>\n${segments.map(formatSegment).join("\n")}\n</transkript>`;
const normalize = (text: string) =>
  text
    .toLocaleLowerCase("tr")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ");

async function ask<T>(
  meetingId: string,
  system: string,
  content: string,
  schema: import("zod").ZodType<T>,
) {
  const result = await runLLM({
    kind: "analysis",
    meetingId,
    system,
    schema,
    messages: [{ role: "user", content }],
  });
  return result.data!;
}

async function merge(meetingId: string, parts: Notes[], maxTokens: number): Promise<Notes> {
  while (parts.length > 1) {
    const groups: Notes[][] = [];
    for (const part of parts) {
      const last = groups.at(-1);
      // Her grupta en az iki not olur ki birleştirme ilerlesin.
      if (
        last &&
        (last.length < 2 || estimateTokens(JSON.stringify([...last, part])) <= maxTokens)
      ) {
        last.push(part);
      } else groups.push([part]);
    }
    parts = await Promise.all(
      groups.map((g) =>
        g.length === 1
          ? g[0]
          : ask(meetingId, MERGE_NOTES, `<notlar>\n${JSON.stringify(g)}\n</notlar>`, NotesSchema),
      ),
    );
  }
  return parts[0];
}

/** Tetikleyicilerin 5 öncesi ve sonrasını, çakışanları birleştirerek döndürür. */
function windows(segments: Segment[], hits: number[]) {
  const keep = new Set<number>();
  for (const hit of hits) for (let i = hit - 5; i <= hit + 5; i++) keep.add(i);
  return segments.filter((_, i) => keep.has(i));
}

export async function analyzeMeeting(meetingId: string): Promise<void> {
  const [row] = await db.select().from(transcripts).where(eq(transcripts.meetingId, meetingId));
  if (!row) throw new Error("Transkript bulunamadı");
  const segments = row.segments;

  const whole = estimateTokens(block(segments));
  const { provider } = await pickProvider({ inputTokens: whole, outputTokens: 4000 });
  const maxTokens = provider.name === "groq" ? GROQ_CHUNK_TOKENS : provider.limits.maxContextTokens;

  const parts = [];
  for (const chunk of chunkSegments(segments, maxTokens)) {
    parts.push(await ask(meetingId, CHUNK_SUMMARY, block(chunk), PartSchema));
  }
  const notes = await merge(
    meetingId,
    parts.map((p) => NotesSchema.parse(p)),
    maxTokens,
  );

  const explicit: DetectedTask[] = [];
  const { botName } = await getSettings();
  const hits = findTriggers(segments, botName);
  if (hits.length) {
    const system = `${DETECT_TASKS}\nBotun adı: ${botName}`;
    for (const chunk of chunkSegments(windows(segments, hits), maxTokens)) {
      explicit.push(...(await ask(meetingId, system, block(chunk), TasksSchema)).tasks);
    }
  }

  // Kaynak cümlesi transkriptte geçmeyen görev uydurulmuş sayılır.
  const haystack = normalize(segments.map((s) => s.text).join(" "));
  const seen: string[] = [];
  const tasks = [
    ...explicit.map((t) => ({ ...t, confidence: "explicit" as const })),
    ...parts
      .flatMap((p) => p.suggestedTasks)
      .map((t) => ({ ...t, confidence: "inferred" as const })),
  ].filter((t) => {
    const quote = normalize(t.sourceQuote);
    if (!quote || !haystack.includes(quote)) return false;
    if (seen.some((s) => s.includes(quote) || quote.includes(s))) return false;
    seen.push(quote);
    return true;
  });

  const values = {
    meetingId,
    summary: notes.summary,
    topics: notes.topics,
    decisions: notes.decisions,
    // Asistana verilen iş zaten görev kartında; aksiyon maddelerinde ikinci kez gösterilmez.
    actionItems: notes.actionItems.filter((a) => {
      const quote = normalize(a.sourceQuote);
      return !explicit.some((t) => {
        const asked = normalize(t.sourceQuote);
        return (
          quote && haystack.includes(asked) && (asked.includes(quote) || quote.includes(asked))
        );
      });
    }),
    openQuestions: notes.openQuestions,
    feedback: notes.feedback,
    speakerStats: speakerStats(segments),
  };
  await db.transaction(async (tx) => {
    await tx
      .insert(meetingNotes)
      .values(values)
      .onConflictDoUpdate({ target: meetingNotes.meetingId, set: values });
    const decided = await tx
      .select({ quote: agentTasks.sourceQuote })
      .from(agentTasks)
      .where(and(eq(agentTasks.meetingId, meetingId), ne(agentTasks.status, "pending_approval")));
    await tx
      .delete(agentTasks)
      .where(and(eq(agentTasks.meetingId, meetingId), eq(agentTasks.status, "pending_approval")));
    const taken = new Set(decided.map((d) => normalize(d.quote ?? "")));
    const fresh = tasks.filter((t) => !taken.has(normalize(t.sourceQuote)));
    if (!fresh.length) return;
    await tx.insert(agentTasks).values(
      fresh.map(({ timestampSec, ...t }) => ({
        ...t,
        meetingId,
        timestampSec: timestampSec === null ? null : Math.round(timestampSec),
      })),
    );
  });
}
