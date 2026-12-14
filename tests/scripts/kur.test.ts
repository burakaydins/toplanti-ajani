import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parseEnv } from "@/lib/env";

function folder() {
  const dir = mkdtempSync(join(tmpdir(), "kur-"));
  for (const file of ["kur.sh", ".env.example"]) copyFileSync(file, join(dir, file));
  return dir;
}

// Sahte docker ve curl: sonuç bu bilgisayardaki kurulumlara bağlı olmasın.
function stubs(hasVolume: boolean, curl = "exit 7") {
  const bin = mkdtempSync(join(tmpdir(), "bin-"));
  writeFileSync(join(bin, "docker"), `#!/bin/sh\nexit ${hasVolume ? 0 : 1}\n`, { mode: 0o755 });
  writeFileSync(join(bin, "curl"), `#!/bin/sh\n${curl}\n`, { mode: 0o755 });
  return `${bin}:${process.env.PATH}`;
}

const run = (dir: string, answers: string[], hasVolume = false, curl?: string) =>
  execFileSync("sh", ["kur.sh"], {
    cwd: dir,
    input: answers.join("\n") + "\n",
    env: { ...process.env, PATH: stubs(hasVolume, curl), KUR_BASLATMA: "0" },
    stdio: "pipe",
  }).toString();

// Docker Compose gibi: tek tırnaklı değer olduğu gibi alınır.
const read = (dir: string) =>
  Object.fromEntries(
    readFileSync(join(dir, ".env"), "utf8")
      .split("\n")
      .filter((l) => l && !l.startsWith("#"))
      .map((l) => [
        l.slice(0, l.indexOf("=")),
        l.slice(l.indexOf("=") + 1).replace(/^'(.*)'$/, "$1"),
      ]),
  );

const answers = ["AIza_uydurma", "bir-model", "0,5", "3"];

test("yalnız Gemini anahtarıyla çalışır bir .env yazar", () => {
  const dir = folder();
  const password = "Ab$1#x &|\\y";
  const output = run(dir, ["ben@ornek.test", password, ...answers]);
  const env = read(dir);
  expect(env.ADMIN_PASSWORD).toBe(password);
  expect(env.AUTH_SECRET.length).toBeGreaterThan(30);
  expect(env.POSTGRES_PASSWORD).not.toBe("toplanti");
  expect(parseEnv(env)).toMatchObject({
    ADMIN_EMAIL: "ben@ornek.test",
    LLM_MODE: "gemini",
    FALLBACK_MODE: "gemini",
    TRANSCRIPTION_MODE: "gemini",
    GEMINI_API_KEY: "AIza_uydurma",
    GEMINI_MODEL: "bir-model",
    GEMINI_PRICE_INPUT_PER_1M: 0.5,
    GEMINI_PRICE_OUTPUT_PER_1M: 3,
  });
  expect(statSync(join(dir, ".env")).mode & 0o077).toBe(0);
  expect(output).not.toContain("AIza_uydurma");
  expect(output).not.toContain(password);
});

test("kısa şifreyi, boş anahtarı ve sayı olmayan fiyatı yeniden sorar", () => {
  const dir = folder();
  run(dir, [
    "ben@ornek.test",
    "kisa",
    "uzun-bir-sifre",
    "",
    "AIza_uydurma",
    "bir-model",
    "bedava",
    "1",
    "2",
  ]);
  expect(read(dir)).toMatchObject({
    ADMIN_PASSWORD: "uzun-bir-sifre",
    GEMINI_API_KEY: "AIza_uydurma",
    GEMINI_PRICE_INPUT_PER_1M: "1",
  });
});

test("veritabanı önceden kurulmuşsa şifresini değiştirmez", () => {
  const dir = folder();
  run(dir, ["ben@ornek.test", "uzun-bir-sifre", ...answers], true);
  expect(read(dir).POSTGRES_PASSWORD).toBe("toplanti");
});

test("dolu portları atlar; HTTP konuşmayan programı da dolu sayar", () => {
  const dir = folder();
  // 52: karşıda bir şey var ama boş yanıt veriyor (ör. Postgres).
  const busy = 'case "$*" in *:3000*|*:5432*) exit 52 ;; esac; exit 7';
  run(dir, ["ben@ornek.test", "uzun-bir-sifre", ...answers], false, busy);
  expect(read(dir)).toMatchObject({
    APP_PORT: "3001",
    APP_BASE_URL: "http://localhost:3001",
    DB_PORT: "5433",
  });
  expect(read(dir).DATABASE_URL).toContain("@localhost:5433/");
});

test("var olan .env dosyasına dokunmaz", () => {
  const dir = folder();
  writeFileSync(join(dir, ".env"), "ESKI=1\n");
  run(dir, []);
  expect(readFileSync(join(dir, ".env"), "utf8")).toBe("ESKI=1\n");
});
