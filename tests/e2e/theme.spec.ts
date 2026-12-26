import { THEME_COLOR_LIGHT } from "@/lib/site";

import { expect, test } from "./test";

test("tema terang tersimpan dan terpasang sebelum halaman digambar", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.goto("/");
  const dark = await background();
  const toggle = page.getByRole("button", { name: "Tema terang" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const light = await background();
  expect(light).not.toBe(dark);

  // Next memasang ulang <meta theme-color> saat pindah halaman; warnanya harus tetap terang.
  const themeColor = page.locator('meta[name="theme-color"]');
  await expect(themeColor).toHaveAttribute("content", THEME_COLOR_LIGHT);
  await page.getByRole("link", { name: "Hasil" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/hasil/);
  await expect(page.getByRole("link", { name: "Hasil" }).filter({ visible: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(themeColor).toHaveAttribute("content", THEME_COLOR_LIGHT);

  // Tanpa JavaScript aplikasi: tema harus sudah benar hanya dari theme.js.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/jadwal");
  expect(await background()).toBe(light);
  await page.unroute("**/_next/static/**/*.js");

  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(await background()).toBe(dark);
  expect(errors).toEqual([]);
});
