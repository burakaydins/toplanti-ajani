import type { Segment } from "@/db/schema";
import { estimateTokens } from "@/lib/ai/types";

export function formatSegment(s: Segment): string {
  const time = `${Math.floor(s.start / 60)}:${String(Math.floor(s.start % 60)).padStart(2, "0")}`;
  const text = s.text.replace(/<\/?transkript>/gi, "");
  return `[${time} | ${Math.floor(s.start)} sn] ${s.speaker ? `${s.speaker}: ` : ""}${text}`;
}

export function chunkSegments(segments: Segment[], maxTokens: number): Segment[][] {
  const chunks: Segment[][] = [];
  let current: Segment[] = [];
  let length = 0;
  for (const segment of segments) {
    const size = formatSegment(segment).length + 1;
    if (current.length && estimateTokens("x".repeat(length + size)) > maxTokens) {
      chunks.push(current);
      current = [];
      length = 0;
    }
    current.push(segment);
    length += size;
  }
  if (current.length) chunks.push(current);
  return chunks;
}
