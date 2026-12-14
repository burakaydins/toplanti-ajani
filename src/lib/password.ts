import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

/** Yönetici hesabının şifresini değiştirir. */
export async function setPassword(password: string): Promise<void> {
  if (password.length < 8) throw new Error("Şifre en az 8 karakter olmalı.");
  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(password, 12) })
    .where(eq(users.role, "admin"));
}
