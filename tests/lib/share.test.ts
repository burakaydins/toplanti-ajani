import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { meetingNotes } from "@/db/schema";
import { shareByEmail } from "@/lib/share";
import { makeMeeting, resetDb } from "../helpers/db";

const mocks = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock("@/lib/mail", () => ({ sendMail: mocks.sendMail }));
vi.mock("@/lib/queue/boss", () => ({ enqueue: vi.fn() }));

let userId: string;
let meetingId: string;

beforeEach(async () => {
  await resetDb();
  vi.resetAllMocks();
  const made = await makeMeeting();
  userId = made.user.id;
  meetingId = made.meeting.id;
  await db.insert(meetingNotes).values({ meetingId, summary: "özet" });
});

test("notlar verilen adreslere gönderilir", async () => {
  expect(await shareByEmail(userId, meetingId, { to: ["a@ornek.test"] })).toBe("ok");
  expect(mocks.sendMail).toHaveBeenCalledExactlyOnceWith({
    to: ["a@ornek.test"],
    subject: "Toplantı notları: Deneme",
    text: expect.stringContaining("## Özet\n\nözet"),
  });
});

test.each([
  [{ to: [] }, "En az bir alıcı gerekli"],
  [{ to: ["yanlis"] }, "Geçersiz e-posta adresi"],
  [null, "En az bir alıcı gerekli"],
])("%j gönderilmez", async (body, message) => {
  await expect(shareByEmail(userId, meetingId, body)).rejects.toMatchObject({
    name: "InvalidDraft",
    message,
  });
  expect(mocks.sendMail).not.toHaveBeenCalled();
});

test("başkasının toplantısı gönderilemez", async () => {
  const other = await makeMeeting("b@localhost.test");
  expect(await shareByEmail(other.user.id, meetingId, { to: ["a@ornek.test"] })).toBe("not_found");
  expect(mocks.sendMail).not.toHaveBeenCalled();
});

test("gönderim hatası mesajıyla döner", async () => {
  mocks.sendMail.mockRejectedValue(new Error("bağlanamadı"));
  await expect(shareByEmail(userId, meetingId, { to: ["a@ornek.test"] })).rejects.toMatchObject({
    name: "InvalidDraft",
    message: "Gönderilemedi: bağlanamadı",
  });
});
