import { execFile } from "node:child_process";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { env } from "./env";

const KEEP = 7;
const pgDump = async (path: string) => {
  await promisify(execFile)("pg_dump", ["--format=custom", "--file", path, env().DATABASE_URL]);
};

export async function backupDatabase(dump = pgDump, now = new Date()): Promise<string> {
  const dir = join(env().DATA_DIR, "backups");
  await mkdir(dir, { recursive: true });
  const path = join(dir, `db-${now.toISOString().slice(0, 10)}.dump`);
  // Yarım kalan yedek, sağlam olanın üzerine yazılmasın.
  await dump(`${path}.tmp`);
  await rename(`${path}.tmp`, path);
  const old = (await readdir(dir))
    .filter((f) => f.endsWith(".dump"))
    .sort()
    .slice(0, -KEEP);
  for (const file of old) await rm(join(dir, file));
  return path;
}
