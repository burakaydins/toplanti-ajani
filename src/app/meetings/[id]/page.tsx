import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { clock, NotesView } from "@/components/notes";
import { StatusBadge } from "@/components/status-badge";
import { TaskCard } from "@/components/task-card";
import { requireUserId } from "@/lib/auth";
import { getMeetingDetail } from "@/lib/detail";

export default async function Meeting({ params }: { params: Promise<{ id: string }> }) {
  const detail = await getMeetingDetail(await requireUserId(), (await params).id);
  if (!detail) notFound();
  const { meeting, transcript, notes, tasks } = detail;
  const working = tasks.some((t) => ["approved", "running"].includes(t.status));
  return (
    <main className="space-y-6">
      <AutoRefresh active={working || !["done", "failed"].includes(meeting.status)} />
      <Link href="/meetings" className="underline">
        ← Toplantılar
      </Link>
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{meeting.title}</h1>
        <StatusBadge status={meeting.status} />
      </header>
      {meeting.status === "waiting_quota" && meeting.waitingUntil && (
        <p>
          Kota dolu. {meeting.waitingUntil.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}{" "}
          sonrasında devam edecek.
        </p>
      )}
      {meeting.status === "failed" && (
        <p role="alert" className="text-destructive">
          {meeting.error}
        </p>
      )}
      {notes && <NotesView notes={notes} />}
      {tasks.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Yapay zekaya verilen görevler</h2>
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </section>
      )}
      {transcript && (
        <details>
          <summary className="cursor-pointer font-semibold">Transkript</summary>
          <ul className="mt-2 space-y-1">
            {transcript.segments.map((s, i) => (
              <li key={i}>
                <span className="text-muted-foreground text-sm">{clock(s.start)}</span>{" "}
                {s.speaker && <strong>{s.speaker}: </strong>}
                {s.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
