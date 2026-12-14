import type { Notes } from "@/lib/analysis/schema";
import type { MeetingDetail } from "@/lib/detail";

export const clock = (sec: number | null) =>
  sec === null ? "" : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

function Section({ title, items }: { title: string; items: React.ReactNode[] }) {
  if (!items.length) return null;
  return (
    <section className="space-y-1">
      <h2 className="font-semibold">{title}</h2>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

const quote = (text: string, sec: number | null) => (
  <span className="text-muted-foreground block text-sm">
    {clock(sec)} “{text}”
  </span>
);

export function NotesView({ notes }: { notes: NonNullable<MeetingDetail["notes"]> }) {
  const topics = (notes.topics ?? []) as Notes["topics"];
  const decisions = (notes.decisions ?? []) as Notes["decisions"];
  const actions = (notes.actionItems ?? []) as Notes["actionItems"];
  const feedback = notes.feedback as Notes["feedback"] | null;
  const stats = notes.speakerStats as { speaker: string; percent: number }[] | null;
  return (
    <div className="space-y-5">
      <section className="space-y-1">
        <h2 className="font-semibold">Özet</h2>
        <p>{notes.summary}</p>
      </section>
      <Section
        title="Konuşulan başlıklar"
        items={topics.map((t) => (
          <>
            <strong>{t.title}</strong> {clock(t.timestampSec)}: {t.description}
          </>
        ))}
      />
      <Section
        title="Kararlar"
        items={decisions.map((d) => (
          <>
            {d.text}
            {quote(d.sourceQuote, d.timestampSec)}
          </>
        ))}
      />
      <Section
        title="Aksiyon maddeleri"
        items={actions.map((a) => (
          <>
            {[a.who, a.what, a.due].filter(Boolean).join(" · ")}
            {quote(a.sourceQuote, a.timestampSec)}
          </>
        ))}
      />
      <Section title="Açık sorular" items={(notes.openQuestions ?? []) as string[]} />
      {stats && (
        <Section title="Konuşma dağılımı" items={stats.map((s) => `${s.speaker}: %${s.percent}`)} />
      )}
      {feedback && (
        <>
          <Section title="Gündemden sapmalar" items={feedback.agendaDrift} />
          <Section title="Karara bağlanmayanlar" items={feedback.unresolved} />
          <Section
            title="Sonraki toplantı için öneriler"
            items={feedback.suggestions.slice(0, 3)}
          />
        </>
      )}
    </div>
  );
}
