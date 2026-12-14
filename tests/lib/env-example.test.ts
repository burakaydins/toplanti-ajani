import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test(".env.example satır sonu açıklaması içermez", () => {
  // Docker Compose boş bir değerin yanındaki açıklamayı değer sanıyor.
  const inline = readFileSync(".env.example", "utf8")
    .split("\n")
    .filter((line) => /^[A-Z0-9_]+=.*#/.test(line));
  expect(inline).toEqual([]);
});
