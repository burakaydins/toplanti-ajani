import { eq } from "drizzle-orm";
import { db } from "@/db";
import { meetingNotes, meetings, settings, users } from "@/db/schema";
import { billingMonth, monthSpendUsd } from "./ai/budget";
import { env } from "./env";
import { mailConfigured, sendMail } from "./mail";

export async function notifyMeetingDone(meetingId: string): Promise<void> {
  if (!mailConfigured()) return;
  const [row] = await db
    .select({ title: meetings.title, email: users.email, summary: meetingNotes.summary })
    .from(meetings)
    .innerJoin(users, eq(users.id, meetings.userId))
    .leftJoin(meetingNotes, eq(meetingNotes.meetingId, meetings.id))
    .where(eq(meetings.id, meetingId));
  if (!row) return;
  await sendMail({
    to: [row.email],
    subject: `Toplantı notları hazır: ${row.title}`,
    text: `${row.summary ?? ""}\n\nNotlar ve onay bekleyen görevler:\n${env().APP_BASE_URL}/meetings/${meetingId}`,
  });
}

export async function warnBudgetIfNeeded(now = new Date()): Promise<void> {
  if (!mailConfigured()) return;
  const budget = env().MONTHLY_BUDGET_USD;
  const spend = await monthSpendUsd(now);
  if (!budget || spend < budget * 0.8) return;
  const [admin] = await db.select().from(users).where(eq(users.role, "admin")).limit(1);
  const [first] = admin ? [admin] : await db.select().from(users).limit(1);
  if (!first) return;
  const key = `budget_warned:${billingMonth(now).key}`;
  const claimed = await db
    .insert(settings)
    .values({ key, value: true })
    .onConflictDoNothing()
    .returning();
  if (!claimed.length) return;
  try {
    await sendMail({
      to: [first.email],
      subject: "Toplantı Ajanı: aylık bütçenin %80'i doldu",
      text: `Bu ayki harcama ${spend.toFixed(2)} $ / ${budget} $. Sınır dolunca ücretsiz moda geçilecek.`,
    });
  } catch (error) {
    await db.delete(settings).where(eq(settings.key, key));
    throw error;
  }
}
