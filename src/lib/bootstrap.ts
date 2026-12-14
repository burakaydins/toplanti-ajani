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

export async function verifyCredentials(
  email: string,
  password: string,
): Promise<{ id: string; email: string } | null> {
  const [user] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  return { id: user.id, email: user.email };
}
