import { and, eq, isNotNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TestConnection } from "@/components/test-connection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";
import { groqAudioSeconds, groqTokensLastDay, monthSpendUsd } from "@/lib/ai/budget";
import { pickProvider } from "@/lib/ai/router";
import { requireUserId } from "@/lib/auth";
import { env } from "@/lib/env";
import { getSettings, saveSettings } from "@/lib/settings";

async function save(form: FormData) {
  "use server";
  await requireUserId();
  try {
    await saveSettings({
      botName: String(form.get("botName")),
      retentionDays: Number(form.get("retentionDays")),
      llmMode: form.get("llmMode") === "free" ? "free" : "gemini",
    });
  } catch {
    redirect("/settings?hata=1");
  }
  revalidatePath("/settings");
  redirect("/settings?kaydedildi=1");
}

/** Gemini kullanılan toplantıların ortalama maliyeti. */
async function averageCost() {
  const rows = await db
    .select({ cost: sql<string>`sum(${llmUsage.costUsd})` })
    .from(llmUsage)
    .where(and(eq(llmUsage.provider, "gemini"), isNotNull(llmUsage.meetingId)))
    .groupBy(llmUsage.meetingId);
  return rows.length ? rows.reduce((s, r) => s + Number(r.cost), 0) / rows.length : 0;
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ hata?: string; kaydedildi?: string }>;
}) {
  await requireUserId();
  const { hata, kaydedildi } = await searchParams;
  const [current, spend, average, tokens, audio] = await Promise.all([
    getSettings(),
    monthSpendUsd(),
    averageCost(),
    groqTokensLastDay(),
    groqAudioSeconds(86_400),
  ]);
  const budget = env().MONTHLY_BUDGET_USD;
  const active = await pickProvider({ inputTokens: 20_000, outputTokens: 4000 }).catch(
    (error: Error) => error.message,
  );
  const REASONS = {
    budget: "aylık bütçe doldu",
    no_price: ".env dosyasında Gemini fiyatları eksik",
    no_credit: "Gemini kredisi kullanılamıyor",
  };
  return (
    <main className="space-y-6">
      <Link href="/meetings" className="underline">
        ← Toplantılar
      </Link>
      <h1 className="text-xl font-semibold">Ayarlar</h1>
      {hata && (
        <p role="alert" className="text-destructive">
          Ayarlar kaydedilemedi: bot adı boş olamaz, süre 1-3650 gün olmalı.
        </p>
      )}
      {kaydedildi && <p role="status">Kaydedildi.</p>}
      <form action={save} className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="botName">Bot adı</Label>
          <Input id="botName" name="botName" defaultValue={current.botName} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="retentionDays">Saklama süresi (gün)</Label>
          <Input
            id="retentionDays"
            name="retentionDays"
            type="number"
            min={1}
            max={3650}
            defaultValue={current.retentionDays}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="llmMode">Analiz sağlayıcısı</Label>
          <select
            id="llmMode"
            name="llmMode"
            defaultValue={current.llmMode}
            className="border-input block w-full rounded-lg border p-2"
          >
            <option value="gemini">Gemini (aylık kredi)</option>
            <option value="free">Groq (ücretsiz)</option>
          </select>
        </div>
        <Button type="submit">Kaydet</Button>
      </form>
      <section className="space-y-1">
        <h2 className="font-semibold">Kullanım</h2>
        <p>
          Aktif sağlayıcı:{" "}
          {typeof active === "string"
            ? `yok (${active})`
            : `${active.provider.name === "gemini" ? "Gemini" : "Groq"}${
                active.fallbackReason ? ` (yedek mod: ${REASONS[active.fallbackReason]})` : ""
              }`}
        </p>
        <p>
          Bu ay: {spend.toFixed(2)} $ / {budget} $
        </p>
        {average > 0 && (
          <p>Tahmini kalan toplantı: {Math.floor(Math.max(0, budget - spend) / average)}</p>
        )}
        <p>Groq, son 24 saat: {tokens.toLocaleString("tr-TR")} / 200.000 token</p>
        <p>Groq ses, son 24 saat: {Math.round(audio / 60)} / 480 dakika</p>
      </section>
      <TestConnection />
      <section className="space-y-1">
        <h2 className="font-semibold">Verilerin nereye gidiyor?</h2>
        <p>
          Ses dosyaları ve veritabanı bu bilgisayarda kalır. Yazıya dökmek için ses,{" "}
          {env().TRANSCRIPTION_MODE === "gemini" ? "Google (Gemini)" : "Groq"} sunucularına; analiz
          için transkript metni{" "}
          {current.llmMode === "free" ? "Groq" : "Google (Gemini), bütçe dolunca Groq"} sunucularına
          gönderilir.
        </p>
      </section>
    </main>
  );
}
