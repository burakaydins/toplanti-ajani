import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

vi.mock("@/app/logout/actions", () => ({ logout: async () => {} }));
vi.mock("@/components/nav-links", () => ({ NavLinks: () => null }));

const { AppHeader } = await import("@/components/app-header");

test("çıkış düğmesi formu gönderir", () => {
  const html = renderToStaticMarkup(createElement(AppHeader));
  const button = html.match(/<button[^>]*>Çıkış<\/button>/)?.[0] ?? "";
  expect(button).toContain('type="submit"');
});
