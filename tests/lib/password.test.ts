import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyCredentials } from "@/lib/bootstrap";
import { setPassword } from "@/lib/password";
import { makeMeeting, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("yeni şifreyle giriş yapılır", async () => {
  const { user } = await makeMeeting();
  await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
  await setPassword("uydurma-sifre-123");
  expect(await verifyCredentials(user.email, "uydurma-sifre-123")).toBeTruthy();
});

test("kısa şifre kabul edilmez", async () => {
  await makeMeeting();
  await expect(setPassword("kisa")).rejects.toThrow("en az 8");
});
