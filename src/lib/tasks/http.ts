import { requireUserId, Unauthorized } from "@/lib/auth";

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Onay ve ret uçlarının ortak denetimi. */
export async function taskRequest(
  request: Request,
  handle: (userId: string, body: unknown) => Promise<"ok" | "conflict" | "not_found">,
) {
  // JSON şartı, başka bir siteden ön denetimsiz istek gönderilmesini engeller.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail(415, "İçerik türü application/json olmalı");
  }
  try {
    const userId = await requireUserId();
    const outcome = await handle(userId, await request.json().catch(() => null));
    if (outcome === "not_found") return fail(404, "Bulunamadı");
    if (outcome === "conflict") return fail(409, "Görev artık onay beklemiyor");
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Unauthorized) return fail(401, error.message);
    if ((error as Error).name === "InvalidDraft") return fail(400, (error as Error).message);
    throw error;
  }
}
