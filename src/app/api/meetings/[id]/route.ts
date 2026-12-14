import { requireUserId, Unauthorized } from "@/lib/auth";
import { getMeetingDetail } from "@/lib/detail";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const detail = await getMeetingDetail(await requireUserId(), (await params).id);
    return detail ? Response.json(detail) : Response.json({ error: "Bulunamadı" }, { status: 404 });
  } catch (error) {
    if (error instanceof Unauthorized)
      return Response.json({ error: error.message }, { status: 401 });
    throw error;
  }
}
