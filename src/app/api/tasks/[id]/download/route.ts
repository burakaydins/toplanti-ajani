import { requireUserId } from "@/lib/auth";
import { getOwnTask } from "@/lib/tasks/approve";
import { calendarFile } from "@/lib/tasks/calendar";
import type { Draft } from "@/lib/tasks/types";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const task = await getOwnTask(await requireUserId(), (await params).id);
  const draft = task?.draft as Draft | null | undefined;
  const result = task?.result as { filename?: string } | null;
  const downloadable = draft?.kind === "document" || draft?.kind === "event";
  if (task?.status !== "done" || !downloadable || !result?.filename) {
    return Response.json({ error: "Bulunamadı" }, { status: 404 });
  }
  const event = draft.kind === "event";
  const body = event ? calendarFile(task.id, draft, task.updatedAt) : draft.markdown;
  return new Response(body, {
    headers: {
      "content-type": `text/${event ? "calendar" : "markdown"}; charset=utf-8`,
      "content-disposition": `attachment; filename="${event ? "etkinlik.ics" : "dokuman.md"}"; filename*=UTF-8''${encodeURIComponent(result.filename)}`,
    },
  });
}
