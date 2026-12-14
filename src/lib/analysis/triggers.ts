import type { Segment } from "@/db/schema";

const words = (text: string) =>
  text
    .toLocaleLowerCase("tr")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
// Türkçe küçültme "AI"yi "aı" yapar; bu yüzden asıl metinde aranır.
const AI = /(?<![\p{L}\p{N}])A[Iİ](?![\p{L}\p{N}])/u;

export function findTriggers(segments: Segment[], botName: string): number[] {
  const bot = words(botName);
  return segments.flatMap((segment, index) => {
    const list = words(segment.text);
    const hit =
      AI.test(segment.text) ||
      list.some(
        (word, i) =>
          (word.startsWith("asistan") && !word.startsWith("asistanlı")) ||
          (word === "yapay" && /^zek[aâ]/.test(list[i + 1] ?? "")) ||
          (bot.length > 0 &&
            bot.every((b, j) =>
              j === bot.length - 1 ? list[i + j]?.startsWith(b) : list[i + j] === b,
            )),
      );
    return hit ? [index] : [];
  });
}
