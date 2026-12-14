import Link from "next/link";
import { clock } from "@/components/notes";
import { ResearchView } from "@/components/research-view";
import { TaskActions } from "@/components/task-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TaskStatus } from "@/db/schema";
import type { MeetingDetail } from "@/lib/detail";
import type { Draft, ResearchResult } from "@/lib/tasks/types";

const STATUS: Record<TaskStatus, [string, string]> = {
  pending_approval: ["Onayını bekliyor", "tone-warn"],
  approved: ["Onaylandı", "tone-info"],
  running: ["Çalışıyor", "tone-info"],
  done: ["Tamamlandı", "tone-ok"],
  rejected: ["Reddedildi", "tone-quiet"],
  failed: ["Başarısız", "tone-bad"],
};

export function TaskCard({ task }: { task: MeetingDetail["tasks"][number] }) {
  const open = task.status === "pending_approval" || task.status === "failed";
  return (
    <Card className={`stripe [--card-spacing:--spacing(5)] ${STATUS[task.status][1]}`}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {task.title}
          {task.confidence === "inferred" && <Badge variant="outline">Öneri</Badge>}
          <span className={`chip ${STATUS[task.status][1]}`}>{STATUS[task.status][0]}</span>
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
        {task.status === "done" && task.type === "calendar_event" && (
          <a href={`/api/tasks/${task.id}/download`} className="underline">
            Takvime ekle (.ics)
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
        {open && (
          <TaskActions
            id={task.id}
            type={task.type}
            title={task.title}
            instruction={task.instruction}
            draft={task.draft as Draft | null}
          />
        )}
      </CardContent>
    </Card>
  );
}
