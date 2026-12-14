import { expect, test } from "vitest";
import config from "../../next.config";

test("sayfalar başka bir sitenin içine gömülemez", async () => {
  const [rule] = await config.headers!();
  expect(rule.source).toBe("/:path*");
  expect(rule.headers).toEqual(
    expect.arrayContaining([
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "same-origin" },
    ]),
  );
});
