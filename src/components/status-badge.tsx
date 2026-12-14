import type { MeetingStatus } from "@/db/schema";

const STATUS: Record<MeetingStatus, [string, string]> = {
  scheduled: ["Sırada", "tone-quiet"],
  joining: ["Bot katılıyor", "tone-info"],
  in_call: ["Toplantıda", "tone-info"],
  transcribing: ["Yazıya dökülüyor", "tone-info"],
  analyzing: ["Analiz ediliyor", "tone-info"],
  done: ["Hazır", "tone-ok"],
  failed: ["Başarısız", "tone-bad"],
  waiting_quota: ["Kota bekleniyor", "tone-warn"],
};

export const meetingTone = (status: MeetingStatus) => STATUS[status][1];

export function StatusBadge({ status }: { status: MeetingStatus }) {
  const [label, tone] = STATUS[status];
  return <span className={`chip ${tone}`}>{label}</span>;
}
