import { requireUserId } from "@/lib/auth";
import { getOwnTask } from "@/lib/tasks/approve";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const task = await getOwnTask(await requireUserId(), (await params).id);
  const draft = task?.draft as { kind?: string; markdown?: string } | null;
  const result = task?.result as { filename?: string } | null;
  if (task?.status !== "done" || draft?.kind !== "document" || !result?.filename) {
    return Response.json({ error: "Bulunamadı" }, { status: 404 });
  }
  return new Response(draft.markdown, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="dokuman.md"; filename*=UTF-8''${encodeURIComponent(result.filename)}`,
    },
  });
}
