import { beforeEach, expect, test } from "vitest";
import { getMeeting, listMeetings } from "@/lib/meetings";
import { makeMeeting, resetDb } from "../helpers/db";

beforeEach(resetDb);

test("başkasının toplantısı görünmez", async () => {
  const a = await makeMeeting("a@localhost.test");
  const b = await makeMeeting("b@localhost.test");
  expect(await getMeeting(b.user.id, a.meeting.id)).toBeNull();
  expect(await getMeeting(a.user.id, a.meeting.id)).toMatchObject({ id: a.meeting.id });
  expect((await listMeetings(b.user.id)).map((m) => m.id)).toEqual([b.meeting.id]);
});

test("geçersiz kimlik hata değil null döner", async () => {
  const { user } = await makeMeeting();
  expect(await getMeeting(user.id, "abc")).toBeNull();
});
