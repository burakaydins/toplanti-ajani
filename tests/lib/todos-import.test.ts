import { expect, test } from "vitest";

// Sayfa bu modülü tek başına yükler; döngüsel içe aktarma yalnız bu sırada patlar.
test("yapılacaklar modülü ilk yüklenen modül olabilir", async () => {
  await expect(import("@/lib/tasks/todos")).resolves.toHaveProperty("listTodos");
});
