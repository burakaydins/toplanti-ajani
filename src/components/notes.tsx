import type { Notes } from "@/lib/analysis/schema";
import type { MeetingDetail } from "@/lib/detail";

export const clock = (sec: number | null) =>
  sec === null ? "" : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

type Item = { at?: number | null; body: React.ReactNode };

function Section({
  title,
  items,
  tone = "tone-quiet",
}: {
  title: string;
  items: Item[];
  tone?: string;
}) {
  if (!items.length) return null;
  const timed = items.some((item) => item.at != null);
  return (
    <section className={`panel space-y-3 ${tone}`}>
      <h2 className="heading">{title}</h2>
      <ul className={timed ? "space-y-3" : "marker:text-primary list-disc space-y-1.5 pl-5"}>
        {items.map((item, i) =>
          timed ? (
            <li key={i} className="timed">
              <span className="stamp">{clock(item.at ?? null)}</span>
              <div>{item.body}</div>
            </li>
          ) : (
            <li key={i}>{item.body}</li>
          ),
        )}
      </ul>
    </section>
  );
}

const quote = (text: string) => (
  <span className="text-muted-foreground block text-sm">“{text}”</span>
);

const plain = (texts: string[]) => texts.map((body) => ({ body }));

export function NotesView({
  notes,
  children,
}: {
  notes: NonNullable<MeetingDetail["notes"]>;
  children?: React.ReactNode;
}) {
  const topics = (notes.topics ?? []) as Notes["topics"];
  const decisions = (notes.decisions ?? []) as Notes["decisions"];
  const actions = (notes.actionItems ?? []) as Notes["actionItems"];
  const feedback = notes.feedback as Notes["feedback"] | null;
  const stats = notes.speakerStats as { speaker: string; percent: number }[] | null;
  return (
    <div className="space-y-8">
      <section className="panel stripe tone-info space-y-2">
        <h2 className="text-lg font-semibold">Özet</h2>
        <p>{notes.summary}</p>
      </section>
      {children}
      <Section
        title="Kararlar"
        tone="tone-ok"
        items={decisions.map((d) => ({
          at: d.timestampSec,
          body: (
            <>
              {d.text}
              {quote(d.sourceQuote)}
            </>
          ),
        }))}
      />
      <Section
        title="Aksiyon maddeleri"
        tone="tone-warn"
        items={actions.map((a) => ({
          at: a.timestampSec,
          body: (
            <>
              {a.who && <strong>{a.who}: </strong>}
              {a.what}
              {a.due && <span className="text-muted-foreground"> (son tarih: {a.due})</span>}
              {quote(a.sourceQuote)}
            </>
          ),
        }))}
      />
      <Section
        title="Açık sorular"
        tone="tone-info"
        items={plain((notes.openQuestions ?? []) as string[])}
      />
      <Section
        title="Konuşulan başlıklar"
        items={topics.map((t) => ({
          at: t.timestampSec,
          body: (
            <>
              <strong>{t.title}</strong>
              <span className="block">{t.description}</span>
            </>
          ),
        }))}
      />
      {stats && stats.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Konuşma dağılımı</h2>
          <ul className="space-y-2">
            {stats.map((s) => (
              <li key={s.speaker}>
                <div className="flex justify-between gap-3 text-sm">
                  <span>{s.speaker}</span>
                  <span className="text-muted-foreground">%{s.percent}</span>
                </div>
                <div className="bg-muted h-1.5 rounded-full">
                  <div
                    className="bg-primary h-1.5 rounded-full"
                    style={{ width: `${Math.min(100, s.percent)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {feedback && (
        <>
          <Section title="Gündemden sapmalar" items={plain(feedback.agendaDrift)} />
          <Section title="Karara bağlanmayanlar" items={plain(feedback.unresolved)} />
          <Section
            title="Sonraki toplantı için öneriler"
            items={plain(feedback.suggestions.slice(0, 3))}
          />
        </>
      )}
    </div>
  );
}
