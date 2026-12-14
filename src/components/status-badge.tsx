import { Badge } from "@/components/ui/badge";
import type { MeetingStatus } from "@/db/schema";

const LABELS: Record<MeetingStatus, string> = {
  scheduled: "Sırada",
  joining: "Bot katılıyor",
  in_call: "Toplantıda",
  transcribing: "Yazıya dökülüyor",
  analyzing: "Analiz ediliyor",
  done: "Hazır",
  failed: "Başarısız",
  waiting_quota: "Kota bekleniyor",
};

export function StatusBadge({ status }: { status: MeetingStatus }) {
  return (
    <Badge variant={status === "failed" ? "destructive" : "secondary"}>{LABELS[status]}</Badge>
  );
}
