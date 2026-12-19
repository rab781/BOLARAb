import { expect, test } from "@playwright/test";

import { stubEmbeds } from "./helpers";

test("beranda menampilkan laga live lalu Tonton membuka halaman laga", async ({ page }) => {
  await stubEmbeds(page);
  await page.goto("/");

  const live = page.getByRole("region", { name: "Sedang live" });
  await expect(live.getByRole("region", { name: "UEFA Champions League" })).toBeVisible();
  // Liga terkunci (Liga 1) disembunyikan secara default.
  await expect(live.getByRole("region", { name: "Liga 1" })).toHaveCount(0);

  await live.getByRole("link", { name: "Tonton Real Betis melawan Como" }).click();
  await expect(page).toHaveURL(/\/match\/real-betis-como-/);
  await expect(page.getByRole("heading", { name: "Real Betis melawan Como" })).toBeAttached();
});

test("toggle menampilkan liga yang tidak tersedia", async ({ page }) => {
  await page.goto("/");
  const live = page.getByRole("region", { name: "Sedang live" });
  await expect(live.getByRole("region", { name: "UEFA Champions League" })).toBeVisible();

  // Checkbox asli disembunyikan (sr-only); klik label seperti pengguna. WebKit tidak mengubah
  // checkbox 1px yang diklik paksa.
  await page.getByText("Tampilkan laga yang tidak tersedia di paket gratis").click();
  await expect(page.getByRole("switch", { name: /tidak tersedia/i })).toBeChecked();
  await expect(live.getByRole("region", { name: "Liga 1" })).toBeVisible();
});
