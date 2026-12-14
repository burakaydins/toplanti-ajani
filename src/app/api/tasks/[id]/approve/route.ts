import { approveTask } from "@/lib/tasks/approve";
import { taskRequest } from "@/lib/tasks/http";
import type { Draft } from "@/lib/tasks/types";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Gövde approveTask içinde şemayla doğrulanır.
  return taskRequest(request, (userId, body) =>
    approveTask(userId, id, (body as { draft: Draft } | null)?.draft as Draft),
  );
}
