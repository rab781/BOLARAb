import { expect, test } from "@playwright/test";

import { stubEmbeds } from "./helpers";

test("cari tim di Favorit, laganya tampil dan tetap ada setelah dimuat ulang", async ({ page }) => {
  await page.goto("/favorit");
  await expect(page.getByText("Belum ada favorit")).toBeVisible();

  await page.getByRole("searchbox", { name: "Tambah favorit" }).fill("betis");
  await page.getByRole("button", { name: "Favoritkan Real Betis" }).click();

  await page.reload();
  const live = page.getByRole("region", { name: "Sedang live" });
  await expect(live.getByRole("article")).toHaveCount(1);
  await expect(live.getByRole("article", { name: "Real Betis melawan Como" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Tim favorit" })).toContainText("Real Betis");
});

test("bintang kompetisi menaikkannya ke atas daftar", async ({ page }) => {
  // Lihat league-filter.spec.ts: laga jadwal di fixtures jatuh pada tanggal UTC besok di WIB.
  const date = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/jadwal?tanggal=${date}`);
  const headings = page.locator("section[aria-labelledby^='league-'] h3");
  await expect(headings.nth(1)).toBeVisible();
  const name = (await headings.last().textContent())!.trim();
  expect(await headings.first().textContent()).not.toBe(name);

  await page.getByRole("button", { name: `Favoritkan ${name}`, exact: true }).click();
  await expect(headings.first()).toHaveText(name);
});

test("bintang tim di halaman laga menandai tim di beranda", async ({ page }) => {
  await stubEmbeds(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Tonton Real Betis melawan Como" }).click();
  const star = page.getByRole("button", { name: "Favoritkan Como" });
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");

  await page.goto("/");
  await expect(page.getByRole("article", { name: "Real Betis melawan Como" })).toContainText(
    "Como(favorit)",
  );
});
