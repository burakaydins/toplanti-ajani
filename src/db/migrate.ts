import { pathToFileURL } from "node:url";
import { ensureAdmin } from "../lib/bootstrap";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "./index";

export async function runMigrations() {
  await migrate(db, { migrationsFolder: "drizzle" });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runMigrations();
  await ensureAdmin();
  process.exit(0);
}
