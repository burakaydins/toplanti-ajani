import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { clock, NotesView } from "@/components/notes";
import { Button } from "@/components/ui/button";
import { ShareNotes } from "@/components/share-notes";
import { StatusBadge } from "@/components/status-badge";
import { TaskCard } from "@/components/task-card";
import { notesMarkdown } from "@/lib/analysis/markdown";
import { requireUserId } from "@/lib/auth";
import { getMeetingDetail } from "@/lib/detail";
import { mailConfigured } from "@/lib/mail";
import { retryMeeting } from "@/lib/meetings";

async function retry(id: string) {
  "use server";
  await retryMeeting(await requireUserId(), id);
  revalidatePath(`/meetings/${id}`);
}

export default async function Meeting({ params }: { params: Promise<{ id: string }> }) {
  const detail = await getMeetingDetail(await requireUserId(), (await params).id);
  if (!detail) notFound();
  const { meeting, transcript, notes, tasks } = detail;
  const working = tasks.some((t) => ["approved", "running"].includes(t.status));
  // Senden iş bekleyen görevler üstte.
  const rank = (status: string) => (["pending_approval", "failed"].includes(status) ? 0 : 1);
  const waitingFirst = [...tasks].sort((a, b) => rank(a.status) - rank(b.status));
  const taskList = tasks.length > 0 && (
    <section className="space-y-3">
      <h2 className="heading tone-warn">Yapay zekaya verilen görevler</h2>
      {waitingFirst.map((task) => (
        <TaskCard key={task.id} task={task} />
      ))}
    </section>
  );
  return (
    <main className="space-y-8">
      <AutoRefresh active={working || !["done", "failed"].includes(meeting.status)} />
      <AppHeader />
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{meeting.title}</h1>
        <StatusBadge status={meeting.status} />
      </header>
      {meeting.status === "waiting_quota" && meeting.waitingUntil && (
        <p>
          Kota dolu. {meeting.waitingUntil.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}{" "}
          sonrasında devam edecek.
        </p>
      )}
      {meeting.status === "failed" && (
        <div className="panel space-y-3">
          <p role="alert" className="text-destructive">
            {meeting.error}
          </p>
          <form action={retry.bind(null, meeting.id)}>
            <Button type="submit">Tekrar dene</Button>
          </form>
        </div>
      )}
      {notes ? <NotesView notes={notes}>{taskList}</NotesView> : taskList}
      {notes && (
        <details className="panel">
          <summary className="cursor-pointer text-lg font-semibold">Notları paylaş</summary>
          <div className="mt-4">
            <ShareNotes
              id={meeting.id}
              text={notesMarkdown(meeting.title, meeting.createdAt, notes)}
              canSend={mailConfigured()}
            />
          </div>
        </details>
      )}
      {transcript && (
        <details className="panel">
          <summary className="cursor-pointer text-lg font-semibold">Transkript</summary>
          <ul className="mt-4 space-y-2.5">
            {transcript.segments.map((s, i) => (
              <li key={i} className="timed">
                <span className="stamp">{clock(s.start)}</span>
                <span>
                  {s.speaker && <strong>{s.speaker}: </strong>}
                  {s.text}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
