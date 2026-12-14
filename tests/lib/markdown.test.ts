import { describe, expect, it } from "vitest";
import { notesMarkdown } from "@/lib/analysis/markdown";

const date = new Date("2026-12-14T21:30:00Z");
const notes = {
  summary: "Teslim tarihi konuşuldu.",
  topics: [{ title: "Teslim", description: "Tarih netleşti.", timestampSec: 30 }],
  decisions: [{ text: "Teslim cuma.", sourceQuote: "GİZLİ-ALINTI", timestampSec: 30 }],
  actionItems: [
    { who: "Deniz", what: "Raporu hazırla", due: "cuma", sourceQuote: "x", timestampSec: null },
    { who: null, what: "Sunumu\ngözden geçir", due: null, sourceQuote: "x", timestampSec: null },
  ],
  openQuestions: ["Bütçe ne olacak?"],
  feedback: { agendaDrift: [], unresolved: [], suggestions: ["GİZLİ-ÖNERİ"] },
  speakerStats: [{ speaker: "GİZLİ-KONUŞMACI", percent: 64 }],
};

describe("notesMarkdown", () => {
  it("paylaşılacak bölümleri sırayla yazar, tarihi İstanbul saatine göre verir", () => {
    expect(notesMarkdown("Mavi Proje", date, notes)).toBe(`# Mavi Proje

15 Aralık 2026

## Özet

Teslim tarihi konuşuldu.

## Kararlar

- Teslim cuma.

## Aksiyon maddeleri

- Deniz: Raporu hazırla (son tarih: cuma)
- Sunumu gözden geçir

## Açık sorular

- Bütçe ne olacak?

## Konuşulan başlıklar

- Teslim: Tarih netleşti.
`);
  });

  it("alıntı, geri bildirim ve konuşma dağılımını dışarıda bırakır", () => {
    expect(notesMarkdown("Mavi Proje", date, notes)).not.toContain("GİZLİ");
  });

  it("boş bölümlerin başlığını yazmaz", () => {
    const empty = {
      summary: "Kısa.",
      topics: [],
      decisions: [],
      actionItems: [],
      openQuestions: [],
    };
    expect(notesMarkdown("Boş", date, empty)).toBe("# Boş\n\n15 Aralık 2026\n\n## Özet\n\nKısa.\n");
  });
});
