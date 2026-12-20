import { expect, type Page, test } from "@playwright/test";

// Laga jadwal di fixtures jatuh pukul 19:00–20:00 UTC hari berjalan = tanggal UTC besok di WIB.
// Buka tanggal itu agar daftar selalu berisi beberapa liga, jam berapa pun tes dijalankan.
function fixtureScheduleDate() {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
}

async function openSchedule(page: Page) {
  await page.goto(`/jadwal?tanggal=${fixtureScheduleDate()}`);
  await expect(page.locator("section[aria-labelledby^='league-']").first()).toBeVisible();
}

test("filter kompetisi Jadwal: pilih liga, masuk URL, ganti tanggal tetap terfilter", async ({
  page,
}) => {
  await openSchedule(page);
  const filter = page.getByRole("navigation", { name: "Pilih kompetisi" });
  await expect(filter.getByRole("link", { name: "Semua" })).toHaveAttribute("aria-current", "true");

  const firstLeague = filter.getByRole("link").nth(1);
  const name = (await firstLeague.locator("span").first().textContent())!.trim();
  await firstLeague.click();

  await expect(page).toHaveURL(/[?&]liga=[a-z0-9-]+$/);
  await expect(firstLeague).toHaveAttribute("aria-current", "true");
  const groups = page.locator("section[aria-labelledby^='league-']");
  await expect(groups).toHaveCount(1);
  await expect(groups.first().getByRole("heading", { level: 3 })).toHaveText(name);

  // Ganti tanggal: filter ikut di URL.
  const strip = page.getByRole("navigation", { name: "Pilih tanggal" });
  await strip.locator("a:not([aria-current])").first().click();
  await expect(page).toHaveURL(/[?&]liga=[a-z0-9-]+$/);
  await expect(filter.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("nama liga membuka halaman kompetisi", async ({ page }) => {
  await openSchedule(page);
  const leagueLink = page.locator("section[aria-labelledby^='league-'] h3 a").first();
  const name = (await leagueLink.textContent())!.trim();
  await leagueLink.click();

  await expect(page).toHaveURL(/\/liga\/[a-z0-9-]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("link", { name: `Jadwal ${name} hari lain` })).toHaveAttribute(
    "href",
    /\/jadwal\?liga=/,
  );
});
