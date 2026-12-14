import { PgBoss } from "pg-boss";
import { env } from "@/lib/env";
import { JOB_NAMES, type JobData, type JobName } from "./names";

let started: Promise<PgBoss> | undefined;

async function start() {
  const boss = new PgBoss(env().DATABASE_URL);
  boss.on("error", (error) => console.error("kuyruk hatası:", error.message));
  await boss.start();
  for (const name of JOB_NAMES) await boss.createQueue(name);
  return boss;
}

export function getBoss() {
  return (started ??= start().catch((error) => {
    started = undefined;
    throw error;
  }));
}

export async function stopQueue() {
  if (!started) return;
  const boss = await started;
  started = undefined;
  await boss.stop({ graceful: false });
}

export async function enqueue(name: JobName, data: JobData, opts?: { startAfterSec?: number }) {
  const boss = await getBoss();
  await boss.send(name, data, {
    // E-posta iki kez gitmesin diye görev yürütme kendiliğinden tekrarlanmaz.
    retryLimit: name === "execute-task" ? 0 : 2,
    retryDelay: 30,
    ...(opts?.startAfterSec ? { startAfter: opts.startAfterSec } : {}),
    // Uzun toplantılarda transkripsiyon varsayılan 15 dakikayı aşabilir.
    expireInSeconds: 3600,
  });
}
