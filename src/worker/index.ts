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

console.log("worker hazır");

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => void boss.stop().then(() => process.exit(0)));
}
