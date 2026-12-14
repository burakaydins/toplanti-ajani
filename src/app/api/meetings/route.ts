import { requireUserId, Unauthorized } from "@/lib/auth";
import { listMeetings } from "@/lib/meetings";

export async function GET() {
  try {
    return Response.json({ meetings: await listMeetings(await requireUserId()) });
  } catch (error) {
    if (error instanceof Unauthorized)
      return Response.json({ error: error.message }, { status: 401 });
    throw error;
  }
}
