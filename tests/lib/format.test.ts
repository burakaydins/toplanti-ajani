import { expect, test } from "vitest";
import { shortDate } from "@/lib/format";

test("gece yarısından sonraki kayıt Türkiye tarihiyle görünür", () => {
  expect(shortDate(new Date("2026-12-14T22:30:00Z"))).toBe("15 Aralık");
});
