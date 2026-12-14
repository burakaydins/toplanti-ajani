import type { JobWithMetadata } from "pg-boss";
import { runMeetingStep } from "@/lib/queue/handlers";
import { getBoss } from "@/lib/queue/boss";
import type { JobData, JobName } from "@/lib/queue/names";

const boss = await getBoss();

// Her kuyruktan tek tek iş alınır: bütçe ve hız sınırı hesabı böylece tutar.
async function on(name: JobName, handler: (data: JobData, lastAttempt: boolean) => Promise<void>) {
  await boss.work<JobData>(
    name,
    { batchSize: 1, includeMetadata: true },
    async ([job]: JobWithMetadata<JobData>[]) => {
      await handler(job.data, job.retryCount >= job.retryLimit);
    },
  );
}

await on("transcribe", (d, last) => runMeetingStep(d.meetingId!, "transcribe", last));
await on("analyze", (d, last) => runMeetingStep(d.meetingId!, "analyze", last));

console.log("worker hazır");

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => void boss.stop().then(() => process.exit(0)));
}
