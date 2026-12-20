import { expect, test } from "@playwright/test";

test("strip tanggal Jadwal: pilih besok, tanggal masuk URL, Back kembali ke hari ini", async ({
  page,
}) => {
  await page.goto("/jadwal");
  const strip = page.getByRole("navigation", { name: "Pilih tanggal" });
  await expect(page.getByRole("heading", { name: "Jadwal hari ini" })).toBeVisible();
  await expect(strip.getByRole("link")).toHaveCount(6);

  const tomorrow = strip.getByRole("link").nth(1);
  await expect(tomorrow).toHaveText(/Besok/);
  await tomorrow.click();

  await expect(page).toHaveURL(/\/jadwal\?tanggal=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("heading", { name: "Jadwal besok" })).toBeVisible();
  await expect(tomorrow).toHaveAttribute("aria-current", "date");

  await page.goBack();
  await expect(page).toHaveURL(/\/jadwal$/);
  await expect(page.getByRole("heading", { name: "Jadwal hari ini" })).toBeVisible();
});

test("strip tanggal Hasil: buka kemarin langsung dari URL", async ({ page }) => {
  await page.goto("/hasil");
  const strip = page.getByRole("navigation", { name: "Pilih tanggal" });
  await expect(strip.getByRole("link")).toHaveCount(8);

  const yesterday = strip.getByRole("link").nth(6);
  await expect(yesterday).toHaveText(/Kemarin/);
  const href = await yesterday.getAttribute("href");
  expect(href).toMatch(/^\/hasil\?tanggal=/);

  await page.goto(href!);
  await expect(page.getByRole("heading", { name: "Hasil kemarin" })).toBeVisible();
  await expect(strip.getByRole("link").nth(6)).toHaveAttribute("aria-current", "date");
});
