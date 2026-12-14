import { backupDatabase } from "@/lib/backup";
import { notifyMeetingDone, warnBudgetIfNeeded } from "@/lib/notify";
import { purgeExpired } from "@/lib/retention";
import { runMeetingStep } from "@/lib/queue/handlers";
import { getBoss } from "@/lib/queue/boss";
import type { JobData, JobName } from "@/lib/queue/names";
import { runTask } from "@/lib/tasks/approve";

const boss = await getBoss();

// Her kuyruktan tek tek iş alınır: bütçe ve hız sınırı hesabı böylece tutar.
async function on(name: JobName, handler: (data: JobData, lastAttempt: boolean) => Promise<void>) {
  const options = { batchSize: 1, includeMetadata: true } as const;
  await boss.work<JobData, void, typeof options>(name, options, async ([job]) => {
    await handler(job.data, job.retryCount >= job.retryLimit);
  });
}

await on("transcribe", (d, last) => runMeetingStep(d.meetingId!, "transcribe", last));
await on("analyze", (d, last) => runMeetingStep(d.meetingId!, "analyze", last));
await on("execute-task", (d) => runTask(d.taskId!));
await on("notify", async (d) => {
  await warnBudgetIfNeeded().catch((e) => console.error("bütçe uyarısı:", e.message));
  await notifyMeetingDone(d.meetingId!);
});
await on("cleanup", async () => void (await purgeExpired()));
await on("backup", async () => void (await backupDatabase()));

// Bilgisayar gece kapalı olabilir; bu yüzden açılışta da bir kez çalışır.
for (const [name, cron] of [
  ["cleanup", "0 3 * * *"],
  ["backup", "30 3 * * *"],
] as const) {
  await boss.schedule(name, cron, {}, { tz: "Europe/Istanbul" });
  await boss.send(name, {});
}

console.log("worker hazır");

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => void boss.stop().then(() => process.exit(0)));
}
