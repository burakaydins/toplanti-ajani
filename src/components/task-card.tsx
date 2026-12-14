import Link from "next/link";
import { clock } from "@/components/notes";
import { ResearchView } from "@/components/research-view";
import { TaskActions } from "@/components/task-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TaskStatus } from "@/db/schema";
import type { MeetingDetail } from "@/lib/detail";
import type { Draft, ResearchResult } from "@/lib/tasks/types";

const STATUS: Record<TaskStatus, string> = {
  pending_approval: "Onay bekliyor",
  approved: "Onaylandı",
  running: "Çalışıyor",
  done: "Tamamlandı",
  rejected: "Reddedildi",
  failed: "Başarısız",
};

export function TaskCard({ task }: { task: MeetingDetail["tasks"][number] }) {
  const supported = ["email_draft", "document", "research", "task_create"].includes(task.type);
  const open = task.status === "pending_approval" || task.status === "failed";
  return (
    <Card className="[--card-spacing:--spacing(5)]">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {task.title}
          {task.confidence === "inferred" && <Badge variant="outline">Öneri</Badge>}
          <Badge variant="secondary">{STATUS[task.status]}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p>{task.instruction}</p>
        {task.sourceQuote && (
          <p className="text-muted-foreground text-sm">
            {clock(task.timestampSec)} {task.requestedBy} “{task.sourceQuote}”
          </p>
        )}
        {task.status === "failed" && <p className="text-destructive">{task.error}</p>}
        {task.status === "done" && task.type === "document" && (
          <a href={`/api/tasks/${task.id}/download`} className="underline">
            Dokümanı indir
          </a>
        )}
        {task.status === "done" && task.type === "email_draft" && <p>E-posta gönderildi.</p>}
        {task.status === "done" && task.type === "task_create" && (
          <Link href="/todos" className="underline">
            Yapılacaklar listesine eklendi
          </Link>
        )}
        {task.status === "done" && task.type === "research" && (
          <ResearchView result={task.result as ResearchResult | null} />
        )}
        {open && supported && (
          <TaskActions
            id={task.id}
            type={task.type}
            title={task.title}
            instruction={task.instruction}
            draft={task.draft as Draft | null}
          />
        )}
        {open && !supported && (
          <p className="text-muted-foreground text-sm">
            Bu görev türü Faz 2&apos;de yapılabilecek.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
