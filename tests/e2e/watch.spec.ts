import { expect, test } from "@playwright/test";

import { LIVE_ID, LOCKED_LIVE_ID, UPCOMING_ID } from "@/tests/fixture-ids";

import { stubEmbeds } from "./helpers";

test("iframe tampil dan ganti sumber mengubah src", async ({ page }) => {
  await stubEmbeds(page);
  await page.goto(`/match/${LIVE_ID}`);

  const frame = page.locator("iframe").filter({ visible: true });
  await expect(frame).toHaveAttribute("src", /source=lola/);
  await expect(frame).not.toHaveAttribute("sandbox");
  await expect(page.frameLocator("iframe").getByText("dummy stream")).toBeVisible();

  await page.getByRole("button", { name: /stream 2/i }).click();
  await expect(frame).toHaveAttribute("src", /source=PPV/);

  await page.getByRole("button", { name: "Stream bermasalah? Coba sumber lain" }).click();
  await expect(frame).toHaveAttribute("src", /source=capo/);

  // Pilihan terakhir diingat setelah halaman dimuat ulang.
  await page.reload();
  await expect(frame).toHaveAttribute("src", /source=capo/);
});

test("laga tanpa sumber menampilkan countdown", async ({ page }) => {
  await page.goto(`/match/${UPCOMING_ID}`);
  await expect(page.getByText("Kick-off dalam")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("laga di liga terkunci menampilkan pesan tidak tersedia", async ({ page }) => {
  await page.goto(`/match/${LOCKED_LIVE_ID}`);
  await expect(page.getByText("Laga ini tidak tersedia di paket gratis")).toBeVisible();
});
