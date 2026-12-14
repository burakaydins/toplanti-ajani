import { and, eq, isNotNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { TestConnection } from "@/components/test-connection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";
import { groqAudioSeconds, groqTokensLastDay, monthSearches, monthSpendUsd } from "@/lib/ai/budget";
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
  const [current, spend, average, tokens, audio, searches] = await Promise.all([
    getSettings(),
    monthSpendUsd(),
    averageCost(),
    groqTokensLastDay(),
    groqAudioSeconds(86_400),
    monthSearches(),
  ]);
  const budget = env().MONTHLY_BUDGET_USD;
  // Groq seçenekleri yalnız anahtarı olan kurulumda görünür.
  const groq = Boolean(env().GROQ_API_KEY);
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
      <AppHeader />
      <h1 className="text-2xl font-semibold">Ayarlar</h1>
      {hata && (
        <p role="alert" className="text-destructive">
          Ayarlar kaydedilemedi: bot adı boş olamaz, süre 1-3650 gün olmalı.
        </p>
      )}
      {kaydedildi && (
        <p role="status" className="chip tone-ok">
          Kaydedildi
        </p>
      )}
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading">Bu ay</h2>
          <span className={`chip ${typeof active === "string" ? "tone-bad" : "tone-ok"}`}>
            {typeof active === "string"
              ? "Yapay zeka kapalı"
              : `${active.provider.name === "gemini" ? "Gemini" : "Groq"} çalışıyor`}
          </span>
        </div>
        {typeof active === "string" ? (
          <p className="text-destructive">{active}</p>
        ) : (
          active.fallbackReason && (
            <p className="text-sm">Yedek mod: {REASONS[active.fallbackReason]}</p>
          )
        )}
        <div className="space-y-1">
          <div className="flex justify-between gap-3">
            <span>Harcama</span>
            <span className="font-semibold tabular-nums">
              {spend.toFixed(2)} $ / {budget} $
            </span>
          </div>
          <div aria-hidden className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="bg-primary h-2 rounded-full"
              style={{ width: `${budget ? Math.min(100, (spend / budget) * 100) : 0}%` }}
            />
          </div>
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {[
            ["Web araması", searches.toLocaleString("tr-TR")],
            ...(average > 0
              ? [["Tahmini kalan toplantı", Math.floor(Math.max(0, budget - spend) / average)]]
              : []),
            ...(groq
              ? [
                  ["Groq token (24 saat)", `${tokens.toLocaleString("tr-TR")} / 200.000`],
                  ["Groq ses (24 saat)", `${Math.round(audio / 60)} / 480 dk`],
                ]
              : []),
          ].map(([label, value]) => (
            <div key={label} className="border-border flex justify-between gap-3 border-b pb-1">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <TestConnection />
      </section>
      <form action={save} className="panel space-y-4">
        <h2 className="heading">Tercihler</h2>
        <div className="space-y-1">
          <Label htmlFor="botName">Asistanın adı</Label>
          <Input id="botName" name="botName" defaultValue={current.botName} required />
          <p className="text-muted-foreground text-sm">
            Toplantıda bu adla ya da “asistan” diyerek iş verebilirsin.
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="retentionDays">Toplantılar kaç gün saklansın?</Label>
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
        {groq ? (
          <div className="space-y-1">
            <Label htmlFor="llmMode">Analizi kim yapsın?</Label>
            <select id="llmMode" name="llmMode" defaultValue={current.llmMode} className="field">
              <option value="gemini">Gemini (aylık kredi)</option>
              <option value="free">Groq (ücretsiz)</option>
            </select>
          </div>
        ) : (
          <input type="hidden" name="llmMode" value="gemini" />
        )}
        <Button type="submit">Kaydet</Button>
      </form>
      <section className="panel stripe tone-info space-y-1">
        <h2 className="font-semibold">Verilerin nereye gidiyor?</h2>
        <p className="text-sm">
          Ses dosyaları ve veritabanı bu bilgisayarda kalır. Yazıya dökmek için ses,{" "}
          {env().TRANSCRIPTION_MODE === "gemini" ? "Google (Gemini)" : "Groq"} sunucularına; analiz
          için transkript metni{" "}
          {current.llmMode === "free"
            ? "Groq"
            : `Google (Gemini)${groq ? ", bütçe dolunca Groq" : ""}`}{" "}
          sunucularına gönderilir.
        </p>
      </section>
    </main>
  );
}
