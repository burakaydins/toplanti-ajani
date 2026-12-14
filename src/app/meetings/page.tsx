import Link from "next/link";
import { logout } from "@/app/logout/actions";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { UploadForm } from "@/components/upload-form";
import { requireUserId } from "@/lib/auth";
import { listMeetings } from "@/lib/meetings";

export default async function Meetings() {
  const meetings = await listMeetings(await requireUserId());
  const busy = meetings.some((m) => !["done", "failed"].includes(m.status));
  return (
    <main className="space-y-6">
      <AutoRefresh active={busy} />
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Toplantılar</h1>
        <nav className="flex items-center gap-3">
          <Link href="/settings" className="underline">
            Ayarlar
          </Link>
          <form action={logout}>
            <Button variant="outline">Çıkış</Button>
          </form>
        </nav>
      </header>
      <UploadForm />
      {meetings.length === 0 && <p>Henüz toplantı yok. İlk kaydını yukarıdan yükle.</p>}
      <ul className="divide-y">
        {meetings.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 py-3">
            <Link href={`/meetings/${m.id}`} className="underline">
              {m.title}
            </Link>
            <span className="flex items-center gap-2 text-sm">
              {m.createdAt.toLocaleDateString("tr-TR")}
              <StatusBadge status={m.status} />
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
