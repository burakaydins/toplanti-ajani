import { sql } from "drizzle-orm";
import { db } from "@/db";
import { runMigrations } from "@/db/migrate";
import { meetings, users } from "@/db/schema";

export async function resetDb() {
  if (!process.env.DATABASE_URL?.includes("toplanti_test")) {
    throw new Error("Testler yalnız toplanti_test veritabanında çalışabilir");
  }
  await runMigrations();
  await db.execute(
    sql`truncate users, meetings, transcripts, meeting_notes, agent_tasks, llm_usage, settings, imported_files cascade`,
  );
}

export async function makeMeeting(email = "a@localhost.test") {
  const [user] = await db.insert(users).values({ email, passwordHash: "x" }).returning();
  const [meeting] = await db
    .insert(meetings)
    .values({ userId: user.id, source: "upload", title: "Deneme", status: "scheduled" })
    .returning();
  return { user, meeting };
}
