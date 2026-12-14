import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { agentTasks, meetingNotes, transcripts } from "@/db/schema";
import { makeMeeting, resetDb } from "../helpers/db";

const session = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/lib/auth", () => ({
  Unauthorized: class extends Error {},
  requireUserId: async () => session.userId,
}));
const { GET } = await import("@/app/api/meetings/[id]/route");

const { GET: download } = await import("@/app/api/meetings/[id]/download/route");

const get = (id: string) => GET(new Request("http://x"), { params: Promise.resolve({ id }) });

beforeEach(resetDb);

test("başkasının toplantısı 404, sahibine dört alan döner", async () => {
  const a = await makeMeeting("a@localhost.test");
  const b = await makeMeeting("b@localhost.test");
  const meetingId = a.meeting.id;
  await db.insert(transcripts).values({ meetingId, segments: [], provider: "groq" });
  await db.insert(meetingNotes).values({ meetingId, summary: "özet" });
  await db.insert(agentTasks).values({ meetingId, type: "document", title: "t", instruction: "i" });

  session.userId = b.user.id;
  expect((await get(meetingId)).status).toBe(404);

  session.userId = a.user.id;
  const body = await (await get(meetingId)).json();
  expect(body.meeting.id).toBe(meetingId);
  expect(body.notes.summary).toBe("özet");
  expect(body.transcript.segments).toEqual([]);
  expect(body.tasks).toHaveLength(1);
});

test("notlar yalnız sahibine indirilir; notu olmayan toplantı 404", async () => {
  const a = await makeMeeting("a@localhost.test");
  const b = await makeMeeting("b@localhost.test");
  const meetingId = a.meeting.id;
  const fetchNotes = () =>
    download(new Request("http://x"), { params: Promise.resolve({ id: meetingId }) });

  session.userId = a.user.id;
  expect((await fetchNotes()).status).toBe(404);

  await db.insert(meetingNotes).values({ meetingId, summary: "özet" });
  session.userId = b.user.id;
  expect((await fetchNotes()).status).toBe(404);

  session.userId = a.user.id;
  const response = await fetchNotes();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
  expect(response.headers.get("content-disposition")).toContain("attachment;");
  expect(await response.text()).toContain("## Özet\n\nözet");
});
