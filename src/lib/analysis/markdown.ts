import type { Notes } from "./schema";

type Shared = {
  summary: string | null;
  topics: unknown;
  decisions: unknown;
  actionItems: unknown;
  openQuestions: unknown;
};

const line = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Notların başkasına gönderilebilecek hâli. Alıntılar, geri bildirim, konuşma dağılımı ve
 * görevler bilerek dışarıda.
 */
export function notesMarkdown(title: string, date: Date, notes: Shared): string {
  const section = (heading: string, items: string[]) =>
    items.length ? `## ${heading}\n\n${items.map((item) => `- ${line(item)}`).join("\n")}` : "";
  const list = <K extends keyof Notes>(value: unknown) => (value ?? []) as Notes[K];
  return (
    [
      `# ${line(title)}`,
      date.toLocaleDateString("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }),
      `## Özet\n\n${notes.summary ?? ""}`,
      section(
        "Kararlar",
        list<"decisions">(notes.decisions).map((d) => d.text),
      ),
      section(
        "Aksiyon maddeleri",
        list<"actionItems">(notes.actionItems).map(
          (a) => `${a.who ? `${a.who}: ` : ""}${a.what}${a.due ? ` (son tarih: ${a.due})` : ""}`,
        ),
      ),
      section("Açık sorular", list<"openQuestions">(notes.openQuestions)),
      section(
        "Konuşulan başlıklar",
        list<"topics">(notes.topics).map((t) => `${t.title}: ${t.description}`),
      ),
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
