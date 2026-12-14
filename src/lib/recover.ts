import { sql } from "drizzle-orm";
import { db } from "@/db";

const GRACE = sql`now() - interval '2 minutes'`;
const liveJob = (key: "meetingId" | "taskId", id: ReturnType<typeof sql>) =>
  sql`exists (select 1 from pgboss.job j where j.data->>${sql.raw(`'${key}'`)} = ${id}::text
        and j.state in ('created', 'retry', 'active'))`;

/**
 * Çökme, yeniden başlatma ya da süre aşımı sonrası kuyrukta karşılığı kalmayan işleri
 * "failed" yapar; böylece arayüz sonsuza kadar beklemez.
 * `orphanRunning`: worker açılışında true; o an hiçbir görev gerçekten çalışıyor olamaz.
 */
export async function sweepStuck(orphanRunning = false): Promise<void> {
  const orphanMeeting = orphanRunning ? sql`m.status in ('transcribing', 'analyzing')` : sql`false`;
  await db.execute(sql`
    update meetings m set status = 'failed', error = 'İş yarıda kaldı. Tekrar deneyebilirsin.'
    where ${orphanMeeting}
       or (m.status in ('scheduled', 'transcribing', 'analyzing', 'waiting_quota')
           and coalesce(m.started_at, m.created_at) < ${GRACE}
           and not ${liveJob("meetingId", sql`m.id`)})`);

  const interrupted =
    "Gönderim yarıda kaldı. E-posta gitmiş olabilir: yeniden onaylamadan önce Gönderilmiş klasörünü kontrol et.";
  const orphan = orphanRunning ? sql`t.status = 'running'` : sql`false`;
  await db.execute(sql`
    update agent_tasks t set status = 'failed', updated_at = now(),
      error = case when t.type = 'email_draft' then ${interrupted} else 'İş yarıda kaldı. Yeniden onaylayabilirsin.' end
    where ${orphan}
       or (t.status in ('approved', 'running') and t.updated_at < ${GRACE}
           and not ${liveJob("taskId", sql`t.id`)})`);
}
