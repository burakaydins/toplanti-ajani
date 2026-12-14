import type { Segment } from "@/db/schema";

const words = (text: string) =>
  text
    .toLocaleLowerCase("tr")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
// Türkçe küçültme "AI"yi "aı" yapar; özel adlarla birlikte asıl metinde aranır.
const CASED = /(?<![\p{L}\p{N}])(?:A\.?[Iİ]\.?|Gemini)(?![\p{L}\p{N}])/u;
const GENERIC = new Set([
  "toplantı",
  "toplanti",
  "asistan",
  "asistanı",
  "asistani",
  "ajan",
  "ajanı",
  "ajani",
  "bot",
  "botu",
  "yapay",
  "zeka",
  "zekâ",
]);

export function findTriggers(segments: Segment[], botName: string): number[] {
  const bot = words(botName);
  const distinctive = bot.filter((b) => b.length >= 3 && !GENERIC.has(b));
  return segments.flatMap((segment, index) => {
    const list = words(segment.text);
    const hit =
      CASED.test(segment.text) ||
      list.some(
        (word, i) =>
          (word.startsWith("asistan") && !word.startsWith("asistanlı")) ||
          /^ajan(?!(?:s|da))/.test(word) ||
          /^bot(?!(?:anik|oks))/.test(word) ||
          (word === "yapay" && /^zek[aâ]/.test(list[i + 1] ?? "")) ||
          /^yapayzek[aâ]/.test(word) ||
          word === "gpt" ||
          word.startsWith("chatgpt") ||
          distinctive.some((d) => word.startsWith(d)) ||
          (bot.length > 0 &&
            bot.every((b, j) =>
              j === bot.length - 1 ? list[i + j]?.startsWith(b) : list[i + j] === b,
            )),
      );
    return hit ? [index] : [];
  });
}
