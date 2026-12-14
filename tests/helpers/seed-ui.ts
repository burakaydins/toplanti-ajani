// Yalnızca arayüzü elle denemek için test veritabanını uydurma veriyle doldurur.
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { agentTasks, meetingNotes, meetings, transcripts, users } from "@/db/schema";
import fixture from "../fixtures/transcript-tr.json";
import { resetDb } from "./db";

await resetDb();
const [user] = await db
  .insert(users)
  .values({ email: "ui@localhost.test", passwordHash: await bcrypt.hash("deneme-sifresi", 10) })
  .returning();
const [meeting] = await db
  .insert(meetings)
  .values({ userId: user.id, source: "upload", title: "Uydurma Mavi Proje", status: "done" })
  .returning();
const meetingId = meeting.id;
await db.insert(transcripts).values({ meetingId, segments: fixture, provider: "groq" });
await db.insert(meetingNotes).values({
  meetingId,
  summary: "Mavi Proje'nin teslim tarihi konuşuldu ve cumaya alınması önerildi.",
  topics: [{ title: "Teslim", description: "Tarih netleştirildi.", timestampSec: 30 }],
  decisions: [{ text: "Teslim cuma.", sourceQuote: fixture[1].text, timestampSec: 30 }],
  actionItems: [],
  openQuestions: ["Rakip fiyatları ne?"],
  feedback: { agendaDrift: [], unresolved: [], suggestions: ["Gündemi önceden paylaş."] },
  speakerStats: [{ speaker: "Deniz", percent: 64 }],
});
await db.insert(agentTasks).values([
  {
    meetingId,
    type: "email_draft",
    title: "Ekibe teslim e-postası",
    instruction: "Teslim tarihini ekibe bildiren e-posta hazırla.",
    sourceQuote: fixture[2].text,
    timestampSec: 40,
    confidence: "explicit",
    draft: { kind: "email", to: [], subject: "Teslim cuma", body: "Merhaba,\nTeslim cuma günü." },
  },
  {
    meetingId,
    type: "research",
    title: "Rakip fiyatları",
    instruction: "Rakip fiyatlarını araştır.",
    confidence: "inferred",
  },
]);
await db.insert(agentTasks).values([
  {
    meetingId,
    type: "task_create",
    title: "Raporu hazırla",
    instruction: "Cumaya kadar uydurma raporu hazırla.",
    params: { recipients: [], dueDate: "2026-12-18" },
  },
  {
    meetingId,
    type: "calendar_event",
    title: "Takip toplantısı",
    instruction: "Salı günü takip toplantısı koy.",
  },
]);
await db.insert(agentTasks).values({
  meetingId,
  type: "research",
  title: "Bitmiş araştırma",
  instruction: "Uydurma araçların fiyatlarını araştır.",
  status: "done",
  result: {
    kind: "research",
    text: "Uydurma bulgu: A aracı aylık 10 $, B aracı 12 $.",
    sources: [{ title: "ornek.test", url: "https://ornek.test" }],
    suggestionsHtml: '<a href="https://ornek.test/ara">uydurma arama önerisi</a>',
  },
});
await db.insert(meetings).values({
  userId: user.id,
  source: "upload",
  title: "Uydurma başarısız kayıt",
  status: "failed",
  error: "Ses bulunamadı: kayıt sessiz",
});
console.log("hazır");
process.exit(0);
