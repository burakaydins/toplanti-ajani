import Link from "next/link";
import { logout } from "@/app/logout/actions";
import { NavLinks } from "@/components/nav-links";
import { Button } from "@/components/ui/button";

export function AppHeader() {
  return (
    <header className="bg-card border-border mb-8 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 sm:px-4">
      <Link href="/meetings" className="flex items-center gap-2 px-1 py-1 text-lg font-bold">
        {/* Kayıt ışığı */}
        <span aria-hidden className="bg-rec ring-rec/25 size-3 rounded-full ring-4" />
        Toplantı Ajanı
      </Link>
      <nav className="flex flex-wrap items-center sm:gap-1">
        <NavLinks />
        <form action={logout}>
          <Button
            type="submit"
            variant="ghost"
            className="text-muted-foreground rounded-full px-2 text-sm sm:px-3 sm:text-base"
          >
            Çıkış
          </Button>
        </form>
      </nav>
    </header>
  );
}
