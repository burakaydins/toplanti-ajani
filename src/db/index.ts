import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

let instance: NodePgDatabase<typeof schema> | undefined;
const connect = () => (instance ??= drizzle(env().DATABASE_URL, { schema }));

// Bağlantı ilk kullanımda açılır; `next build` sırasında veritabanı gerekmez.
export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_target, key) {
    const real = connect();
    const value = Reflect.get(real, key);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
