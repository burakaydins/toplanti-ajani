import "./globals.css";

export const metadata = { title: "Toplantı Ajanı" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="mx-auto max-w-3xl px-5 pt-6 pb-20">{children}</body>
    </html>
  );
}
