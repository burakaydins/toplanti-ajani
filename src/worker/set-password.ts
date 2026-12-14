// Şifre standart girdiden okunur; komut satırında ve kayıtlarda görünmez.
import { readFileSync } from "node:fs";
import { setPassword } from "@/lib/password";

try {
  await setPassword(readFileSync(0, "utf8").replace(/\r?\n$/, ""));
  console.log("Şifre değiştirildi.");
  process.exit(0);
} catch (error) {
  console.log((error as Error).message);
  process.exit(1);
}
