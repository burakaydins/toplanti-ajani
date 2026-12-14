import { expect, test } from "vitest";
import { chunkSegments, formatSegment } from "@/lib/analysis/chunk";
import { speakerStats } from "@/lib/analysis/stats";
import { findTriggers } from "@/lib/analysis/triggers";
import { estimateTokens } from "@/lib/ai/types";

const seg = (text: string, start = 0, end = 1, speaker: string | null = null) => ({
  speaker,
  start,
  end,
  text,
});

test("konuşma dağılımı süreye göre hesaplanır", () => {
  expect(speakerStats([seg("a", 0, 30, "A"), seg("b", 30, 40, "B")])).toEqual([
    { speaker: "A", percent: 75 },
    { speaker: "B", percent: 25 },
  ]);
  expect(speakerStats([seg("a"), seg("b")])).toBeNull();
});

test.each([
  "Asistan, not al",
  "bunu asistana söyleyelim",
  "ASİSTAN bak",
  "AI bunu yapsın",
  "bunu AI'ya verelim",
  "A.I. özet çıkarsın",
  "YAPAY ZEKA araştırsın",
  "yapay zekâya bırakalım",
  "yapayzekaya soralım",
  "ajan bunu not alsın",
  "bota yazdıralım",
  "ChatGPT'ye hazırlatalım",
  "Gemini'ye soralım",
  "Robo, hazırla",
])("tetikleyici bulunur: %s", (text) => {
  expect(findTriggers([seg(text)], "Robo Asistan")).toEqual([0]);
});

test.each([
  "daire kiraladık",
  "the detail is fine",
  "asistanlık yaptım",
  "yapay çiçek",
  "ai ai",
  "reklam ajansıyla görüştük",
  "ajandama yazdım",
  "botanik bahçesi",
  "senin gemini gördük",
])("tetiklemez: %s", (text) => {
  expect(findTriggers([seg(text)], "Robo Asistan")).toEqual([]);
});

test("parçalar sınırı aşmaz, segment bölünmez, sıra korunur", () => {
  const segments = Array.from({ length: 50 }, (_, i) => seg(`cümle ${i} ${"x".repeat(60)}`, i));
  const chunks = chunkSegments(segments, 100);
  expect(chunks.length).toBeGreaterThan(1);
  for (const chunk of chunks) {
    expect(estimateTokens(chunk.map(formatSegment).join("\n"))).toBeLessThanOrEqual(100);
  }
  expect(chunks.flat()).toEqual(segments);
});
