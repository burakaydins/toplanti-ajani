import { beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentTasks } from "@/db/schema";
import { approveTask } from "@/lib/tasks/approve";
import { calendarFile, calendarTask } from "@/lib/tasks/calendar";
import { prepareDrafts } from "@/lib/tasks/executor";
import { makeMeeting, resetDb } from "../helpers/db";

const mocks = vi.hoisted(() => ({ runLLM: vi.fn() }));
vi.mock("@/lib/queue/boss", () => ({ enqueue: vi.fn() }));
vi.mock("@/lib/ai/router", () => ({ runLLM: mocks.runLLM }));

const event = {
  kind: "event" as const,
  title: "Takip; Mavi, Proje",
  start: "2026-12-22T14:30",
  durationMin: 45,
  location: "",
  description: "Birinci satır\nİkinci satır",
};

let userId: string;
let meetingId: string;
let taskId: string;
const task = async () => (await db.select().from(agentTasks).where(eq(agentTasks.id, taskId)))[0];

beforeEach(async () => {
  await resetDb();
  vi.resetAllMocks();
  const made = await makeMeeting();
  userId = made.user.id;
  meetingId = made.meeting.id;
  const [row] = await db
    .insert(agentTasks)
    .values({ meetingId, type: "calendar_event", title: "t", instruction: "salıya toplantı koy" })
    .returning();
  taskId = row.id;
});

test("taslak modelden alınır, bilinmeyen başlangıç boş kalır", async () => {
  mocks.runLLM.mockResolvedValue({
    data: { title: "Takip", start: null, durationMin: null, description: "d" },
  });
  await prepareDrafts(meetingId);
  expect((await task()).draft).toEqual({
    kind: "event",
    title: "Takip",
    start: "",
    durationMin: 60,
    location: "",
    description: "d",
  });
});

test("başlangıç boşken onaylanmaz", async () => {
  await expect(approveTask(userId, taskId, { ...event, start: "" })).rejects.toMatchObject({
    name: "InvalidDraft",
    message: "Başlangıç tarihi ve saati gerekli",
  });
});

test("dosya İstanbul saatini UTC'ye çevirir ve özel karakterleri kaçırır", () => {
  const ics = calendarFile("abc", event, new Date("2026-12-15T10:00:00Z"));
  expect(ics).toContain("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n");
  expect(ics).toContain("UID:abc@toplanti-ajani\r\n");
  expect(ics).toContain("DTSTAMP:20261215T100000Z\r\n");
  expect(ics).toContain("DTSTART:20261222T113000Z\r\n");
  expect(ics).toContain("DTEND:20261222T121500Z\r\n");
  expect(ics).toContain(String.raw`SUMMARY:Takip\; Mavi\, Proje`);
  const slash = calendarFile("abc", { ...event, location: String.raw`a\b` }, new Date(0));
  expect(slash).toContain(String.raw`LOCATION:a\\b`);
  expect(ics).toContain("DESCRIPTION:Birinci satır\\nİkinci satır\r\n");
  expect(ics).not.toContain("LOCATION");
  expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
});

test("uzun satırlar 75 bayttan bölünür, Türkçe harf parçalanmaz", () => {
  const long = "ğüşıöç".repeat(40);
  const ics = calendarFile("abc", { ...event, description: long }, new Date(0));
  for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  expect(ics.replaceAll("\r\n ", "")).toContain(`DESCRIPTION:${long}`);
});

test("yürütme yalnız dosya adını kaydeder", async () => {
  expect(await calendarTask.execute({} as never, event)).toEqual({
    kind: "event",
    filename: "Takip Mavi Proje.ics",
  });
});
