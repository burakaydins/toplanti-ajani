import { backupDatabase } from "@/lib/backup";
import { notifyMeetingDone, warnBudgetIfNeeded } from "@/lib/notify";
import { sweepStuck } from "@/lib/recover";
import { purgeExpired } from "@/lib/retention";
import { env } from "@/lib/env";
import { importRecordings } from "@/lib/recordings";
import { runMeetingStep } from "@/lib/queue/handlers";
import { getBoss } from "@/lib/queue/boss";
import type { JobData, JobName } from "@/lib/queue/names";
import { runTask } from "@/lib/tasks/approve";

const boss = await getBoss();

// Kuyruk dinleyicileri başlamadan önce yarım kalmış işler temizlenir; yoksa yeni başlayan iş de silinir.
const sweep = (orphanRunning = false) =>
  sweepStuck(orphanRunning).catch((e) => console.error("takılan iş taraması:", e.message));
await sweep(true);
setInterval(sweep, 5 * 60_000);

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

const { ZOOM_WATCH_DIR } = env();
if (ZOOM_WATCH_DIR) {
  let scanning = false;
  const scan = async () => {
    if (scanning) return;
    scanning = true;
    try {
      const count = await importRecordings(ZOOM_WATCH_DIR);
      if (count) console.log(`klasörden ${count} kayıt alındı`);
    } catch (error) {
      console.error("kayıt klasörü taraması:", (error as Error).message);
    } finally {
      scanning = false;
    }
  };
  await scan();
  setInterval(scan, 60_000);
}

console.log("worker hazır");

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => void boss.stop().then(() => process.exit(0)));
}
