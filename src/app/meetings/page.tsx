import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { meetingTone, StatusBadge } from "@/components/status-badge";
import { UploadForm } from "@/components/upload-form";
import { requireUserId } from "@/lib/auth";
import { listMeetings } from "@/lib/meetings";

export default async function Meetings() {
  const meetings = await listMeetings(await requireUserId());
  const busy = meetings.some((m) => !["done", "failed"].includes(m.status));
  return (
    <main className="space-y-6">
      <AutoRefresh active={busy} />
      <AppHeader />
      <h1 className="text-2xl font-semibold">Toplantılar</h1>
      <UploadForm />
      {meetings.length === 0 ? (
        <p className="text-muted-foreground text-center">
          Henüz toplantı yok. İlk kaydını yukarıdan yükle.
        </p>
      ) : (
        <ul className="space-y-2">
          {meetings.map((m) => (
            <li key={m.id}>
              <Link
                href={`/meetings/${m.id}`}
                className={`panel stripe ${meetingTone(m.status)} hover:border-primary flex flex-wrap items-center justify-between gap-x-4 gap-y-1 !py-3.5`}
              >
                <span className="font-semibold">{m.title}</span>
                <span className="text-muted-foreground flex items-center gap-3 text-sm">
                  {m.createdAt.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}
                  <StatusBadge status={m.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
