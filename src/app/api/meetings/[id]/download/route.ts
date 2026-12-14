import { notesMarkdown } from "@/lib/analysis/markdown";
import { requireUserId } from "@/lib/auth";
import { getMeetingDetail } from "@/lib/detail";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const detail = await getMeetingDetail(await requireUserId(), (await params).id);
  if (!detail?.notes) return Response.json({ error: "Bulunamadı" }, { status: 404 });
  const { meeting, notes } = detail;
  const filename = `${meeting.title.replace(/[/\\\p{Cc}]+/gu, " ").trim() || "toplanti"}.md`;
  return new Response(notesMarkdown(meeting.title, meeting.createdAt, notes), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="notlar.md"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}
