import type { Segment } from "@/db/schema";

export function speakerStats(segments: Segment[]) {
  const seconds = new Map<string, number>();
  for (const s of segments) {
    if (s.speaker) seconds.set(s.speaker, (seconds.get(s.speaker) ?? 0) + (s.end - s.start));
  }
  const total = [...seconds.values()].reduce((a, b) => a + b, 0);
  if (!total) return null;
  return [...seconds]
    .map(([speaker, value]) => ({ speaker, percent: Math.round((value / total) * 100) }))
    .sort((a, b) => b.percent - a.percent);
}
