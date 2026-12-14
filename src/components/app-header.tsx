import Link from "next/link";
import { logout } from "@/app/logout/actions";
import { Button } from "@/components/ui/button";

export function AppHeader() {
  return (
    <header className="border-border mb-8 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
      <Link href="/meetings" className="text-primary font-semibold">
        Toplantı Ajanı
      </Link>
      <nav className="flex items-center gap-1">
        <Link href="/meetings" className="hover:bg-muted rounded-lg px-3 py-2">
          Toplantılar
        </Link>
        <Link href="/todos" className="hover:bg-muted rounded-lg px-3 py-2">
          Yapılacaklar
        </Link>
        <Link href="/settings" className="hover:bg-muted rounded-lg px-3 py-2">
          Ayarlar
        </Link>
        <form action={logout}>
          <Button variant="ghost">Çıkış</Button>
        </form>
      </nav>
    </header>
  );
}
