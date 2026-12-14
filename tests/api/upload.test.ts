import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { meetings, users } from "@/db/schema";
import { stopQueue } from "@/lib/queue/boss";
import { resetDb } from "../helpers/db";
import { setEnv } from "../helpers/fakes";

const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/lib/auth", () => {
  class Unauthorized extends Error {}
  return {
    Unauthorized,
    requireUserId: async () => {
      if (!session.userId) throw new Unauthorized("Oturum gerekli");
      return session.userId;
    },
  };
});
const { POST } = await import("@/app/api/meetings/upload/route");

let dir: string;
const upload = (
  filename: string,
  bytes: Uint8Array<ArrayBuffer>,
  type = "application/octet-stream",
) =>
  POST(
    new Request(`http://x/api/meetings/upload?filename=${filename}&title=Deneme`, {
      method: "POST",
      headers: { "content-type": type },
      body: bytes,
    }),
  );
const files = () => readdir(join(dir, "uploads")).catch(() => []);

beforeEach(async () => {
  await resetDb();
  dir = await mkdtemp(join(tmpdir(), "up-"));
  setEnv({ DATA_DIR: dir, MAX_UPLOAD_MB: "20" });
  const [user] = await db
    .insert(users)
    .values({ email: "u@localhost.test", passwordHash: "x" })
    .returning();
  session.userId = user.id;
});
afterAll(async () => {
  await stopQueue();
  await rm(dir, { recursive: true, force: true });
});

test("büyük dosya kesilmeden diske yazılır", async () => {
  const bytes = new Uint8Array(12 * 1024 * 1024).map((_, i) => i % 251);
  const response = await upload("toplanti.m4a", bytes);
  expect(response.status).toBe(201);
  const [name] = await files();
  expect(Buffer.compare(await readFile(join(dir, "uploads", name)), Buffer.from(bytes))).toBe(0);
  const [meeting] = await db.select().from(meetings);
  expect(meeting).toMatchObject({ title: "Deneme", status: "scheduled", source: "upload" });
});

test("oturumsuz istek dosya oluşturmaz", async () => {
  session.userId = null;
  expect((await upload("a.mp3", new Uint8Array(10))).status).toBe(401);
  expect(await files()).toEqual([]);
});

test("desteklenmeyen uzantı ve içerik türü reddedilir", async () => {
  expect((await upload("a.exe", new Uint8Array(10))).status).toBe(400);
  expect((await upload("a.mp3", new Uint8Array(10), "text/plain")).status).toBe(415);
  expect(await files()).toEqual([]);
});

test("sınırı aşan dosya 413 alır ve yarım dosya kalmaz", async () => {
  setEnv({ DATA_DIR: dir, MAX_UPLOAD_MB: "1" });
  expect((await upload("a.mp3", new Uint8Array(2 * 1024 * 1024))).status).toBe(413);
  expect(await files()).toEqual([]);
  expect(await db.select().from(meetings)).toEqual([]);
});
