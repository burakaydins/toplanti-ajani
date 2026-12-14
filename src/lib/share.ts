import { z } from "zod";
import { notesMarkdown } from "@/lib/analysis/markdown";
import { getMeetingDetail } from "@/lib/detail";
import { sendMail } from "@/lib/mail";
import { InvalidDraft } from "@/lib/tasks/approve";

const required = "En az bir alıcı gerekli";
const Body = z.object(
  {
    to: z
      .array(z.email("Geçersiz e-posta adresi"), required)
      .min(1, required)
      .max(20, "En çok 20 alıcı"),
  },
  required,
);

/** Kullanıcının düğmeye basması onaydır; bu yol görevlerden ya da modelden çağrılmaz. */
export async function shareByEmail(userId: string, meetingId: string, body: unknown) {
  const detail = await getMeetingDetail(userId, meetingId);
  if (!detail?.notes) return "not_found" as const;
  const parsed = Body.safeParse(body);
  if (!parsed.success) throw new InvalidDraft(parsed.error.issues[0].message);
  const { meeting, notes } = detail;
  try {
    await sendMail({
      to: parsed.data.to,
      subject: `Toplantı notları: ${meeting.title}`,
      text: notesMarkdown(meeting.title, meeting.createdAt, notes),
    });
  } catch (error) {
    throw new InvalidDraft(`Gönderilemedi: ${(error as Error).message}`);
  }
  return "ok" as const;
}
