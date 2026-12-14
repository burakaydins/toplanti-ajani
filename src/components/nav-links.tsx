"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/meetings", "Toplantılar"],
  ["/todos", "Yapılacaklar"],
  ["/settings", "Ayarlar"],
];

export function NavLinks() {
  const path = usePathname();
  return LINKS.map(([href, label]) => (
    <Link
      key={href}
      href={href}
      aria-current={path.startsWith(href) ? "page" : undefined}
      className="hover:bg-muted aria-[current]:bg-primary aria-[current]:text-primary-foreground rounded-full px-2 py-1.5 text-sm font-medium sm:px-3 sm:text-base"
    >
      {label}
    </Link>
  ));
}
