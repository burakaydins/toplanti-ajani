import { beforeEach, expect, test } from "vitest";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureAdmin, verifyCredentials } from "@/lib/bootstrap";
import { resetEnvCache } from "@/lib/env";
import { resetDb } from "../helpers/db";

beforeEach(async () => {
  await resetDb();
  process.env.ADMIN_EMAIL = "Admin@Localhost.test";
  process.env.ADMIN_PASSWORD = "dogru-sifre";
  resetEnvCache();
});

test("ensureAdmin tek admin açar ve şifreyi hash'ler", async () => {
  await ensureAdmin();
  await ensureAdmin();
  const rows = await db.select().from(users);
  expect(rows).toHaveLength(1);
  expect(rows[0].role).toBe("admin");
  expect(rows[0].passwordHash).not.toBe("dogru-sifre");
});

test("kimlik doğrulama yalnızca doğru şifreyi kabul eder", async () => {
  await ensureAdmin();
  expect(await verifyCredentials("admin@localhost.test", "dogru-sifre")).toMatchObject({
    email: "admin@localhost.test",
  });
  expect(await verifyCredentials("admin@localhost.test", "yanlis")).toBeNull();
  expect(await verifyCredentials("yok@localhost.test", "dogru-sifre")).toBeNull();
});

test("hiç kullanıcı yokken .env eksikse açık hata verir", async () => {
  delete process.env.ADMIN_PASSWORD;
  resetEnvCache();
  await expect(ensureAdmin()).rejects.toThrow("ADMIN_EMAIL");
});
