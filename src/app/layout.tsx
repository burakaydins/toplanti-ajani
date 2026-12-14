import "./globals.css";

export const metadata = { title: "Toplantı Ajanı" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="mx-auto max-w-3xl p-4 text-neutral-900">{children}</body>
    </html>
  );
}
