import { rejectTask } from "@/lib/tasks/approve";
import { taskRequest } from "@/lib/tasks/http";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return taskRequest(request, (userId) => rejectTask(userId, id));
}
