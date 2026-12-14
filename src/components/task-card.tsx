import { clock } from "@/components/notes";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MeetingDetail } from "@/lib/detail";

export function TaskCard({ task }: { task: MeetingDetail["tasks"][number] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {task.title}
          {task.confidence === "inferred" && <Badge variant="outline">Öneri</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p>{task.instruction}</p>
        {task.sourceQuote && (
          <p className="text-muted-foreground text-sm">
            {clock(task.timestampSec)} {task.requestedBy} “{task.sourceQuote}”
          </p>
        )}
      </CardContent>
    </Card>
  );
}
