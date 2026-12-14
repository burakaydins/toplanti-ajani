import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { env } from "./env";

export async function ensureAdmin(): Promise<void> {
  const [existing] = await db.select({ id: users.id }).from(users).limit(1);
  if (existing) return;
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = env();
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error("İlk açılış için .env dosyasında ADMIN_EMAIL ve ADMIN_PASSWORD gerekli.");
  }
  await db
    .insert(users)
    .values({
      email: ADMIN_EMAIL.trim().toLowerCase(),
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      role: "admin",
    })
    .onConflictDoNothing();
}

const MAX_FAILS = 10;
const LOCK_MS = 15 * 60_000;
// Bellekte tutulur: uygulama yeniden başlayınca sıfırlanır.
const fails = new Map<string, { count: number; until: number }>();

export async function verifyCredentials(
  email: string,
  password: string,
  now = Date.now(),
): Promise<{ id: string; email: string } | null> {
  const [user] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
  if (!user) return null;
  const seen = fails.get(user.id);
  const recent = seen && seen.until > now ? seen : undefined;
  if (recent && recent.count >= MAX_FAILS) return null;
  // Sayaç şifre karşılaştırmasından önce artar; aynı anda gelen denemeler sınırı aşamaz.
  fails.set(user.id, { count: (recent?.count ?? 0) + 1, until: now + LOCK_MS });
  if (!(await bcrypt.compare(password, user.passwordHash))) return null;
  fails.delete(user.id);
  return { id: user.id, email: user.email };
}
