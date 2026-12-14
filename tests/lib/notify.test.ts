import { beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";
import { notifyMeetingDone, warnBudgetIfNeeded } from "@/lib/notify";
import { makeMeeting, resetDb } from "../helpers/db";
import { setEnv } from "../helpers/fakes";

const mocks = vi.hoisted(() => ({ sendMail: vi.fn(), configured: true }));
vi.mock("@/lib/mail", () => ({
  sendMail: mocks.sendMail,
  mailConfigured: () => mocks.configured,
}));

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  mocks.configured = true;
  setEnv({ APP_BASE_URL: "http://localhost:3100" });
});

test("sonuç e-postası toplantı sahibine bağlantıyla gider", async () => {
  const { meeting } = await makeMeeting("sahip@localhost.test");
  await notifyMeetingDone(meeting.id);
  expect(mocks.sendMail.mock.calls[0][0].to).toEqual(["sahip@localhost.test"]);
  expect(mocks.sendMail.mock.calls[0][0].text).toContain(
    `http://localhost:3100/meetings/${meeting.id}`,
  );
});

test("SMTP tanımsızsa sessizce atlanır", async () => {
  mocks.configured = false;
  const { meeting } = await makeMeeting();
  await expect(notifyMeetingDone(meeting.id)).resolves.toBeUndefined();
  expect(mocks.sendMail).not.toHaveBeenCalled();
});

test("bütçe uyarısı %80'de ayda bir kez gider", async () => {
  await makeMeeting();
  const spend = (costUsd: number) =>
    db.insert(llmUsage).values({ provider: "gemini", model: "m", kind: "analysis", costUsd });
  await spend(7);
  await warnBudgetIfNeeded();
  expect(mocks.sendMail).not.toHaveBeenCalled();
  await spend(0.5);
  await warnBudgetIfNeeded();
  await warnBudgetIfNeeded();
  expect(mocks.sendMail).toHaveBeenCalledTimes(1);
});
