import Link from "next/link";
import { logout } from "@/app/logout/actions";
import { NavLinks } from "@/components/nav-links";
import { Button } from "@/components/ui/button";

export function AppHeader() {
  return (
    <header className="border-border mb-8 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
      <Link href="/meetings" className="flex items-center gap-2 text-lg font-bold">
        {/* Kayıt ışığı */}
        <span aria-hidden className="bg-rec ring-rec/25 size-3 rounded-full ring-4" />
        Toplantı Ajanı
      </Link>
      <nav className="flex flex-wrap items-center sm:gap-1">
        <NavLinks />
        <form action={logout}>
          <Button variant="ghost" className="text-muted-foreground px-2 sm:px-4">
            Çıkış
          </Button>
        </form>
      </nav>
    </header>
  );
}
