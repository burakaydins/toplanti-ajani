import { testConnection } from "@/lib/ai/test-connection";
import { requireUserId, Unauthorized } from "@/lib/auth";

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "İçerik türü application/json olmalı" }, { status: 415 });
  }
  try {
    await requireUserId();
    return Response.json(await testConnection());
  } catch (error) {
    const status = error instanceof Unauthorized ? 401 : 502;
    return Response.json({ error: (error as Error).message }, { status });
  }
}
