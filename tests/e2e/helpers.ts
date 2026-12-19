import type { Page } from "@playwright/test";

/** Iframe stream diarahkan ke halaman dummy; E2E tidak menguji isi stream (testing-standards.md §6). */
export async function stubEmbeds(page: Page) {
  await page.route("https://embed.test/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>dummy stream</title><p>dummy stream</p>",
    }),
  );
}
