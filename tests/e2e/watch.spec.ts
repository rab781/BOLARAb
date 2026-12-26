import { LIVE_HT_ID, LIVE_ID, LOCKED_LIVE_ID, UPCOMING_ID } from "@/tests/fixture-ids";

import { stubEmbeds } from "./helpers";
import { expect, test } from "./test";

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
  // Kick-off di fixtures selalu 20:00 UTC hari ini; tanpa jam tetap, tes gagal setelah lewat.
  await page.clock.setFixedTime(`${new Date().toISOString().slice(0, 10)}T19:00:00Z`);
  await page.goto(`/match/${UPCOMING_ID}`);
  await expect(page.getByText("Kick-off dalam")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("laga di liga terkunci menampilkan pesan tidak tersedia", async ({ page }) => {
  await page.goto(`/match/${LOCKED_LIVE_ID}`);
  await expect(page.getByText("Laga ini tidak tersedia di paket gratis")).toBeVisible();
});

test("mode teater memperbesar player tanpa memuat ulang stream", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "mode teater hanya di layar lebar");
  let embedLoads = 0;
  await stubEmbeds(page);
  page.on("request", (request) => {
    if (request.url().startsWith("https://embed.test/")) embedLoads += 1;
  });
  await page.goto(`/match/${LIVE_ID}`);
  const frame = page.locator("iframe").filter({ visible: true });
  await expect(page.frameLocator("iframe").getByText("dummy stream")).toBeVisible();
  const before = (await frame.boundingBox())!;
  expect(embedLoads).toBe(1);

  await page.getByRole("button", { name: "Mode teater" }).click();
  await expect(page.getByRole("button", { name: "Keluar dari mode teater" })).toBeInViewport();
  const after = (await frame.boundingBox())!;
  expect(after.width).toBeGreaterThan(before.width * 1.2);
  expect(embedLoads).toBe(1);

  // Pindah laga lewat panel: mode teater tetap aktif.
  await page
    .getByRole("region", { name: "Laga live lain" })
    .getByRole("link", { name: "Tonton Slovan Bratislava melawan Shakhtar Donetsk" })
    .click();
  await expect(page).toHaveURL(new RegExp(LIVE_HT_ID));
  await expect(
    page.getByRole("button", { name: "Keluar dari mode teater" }).filter({ visible: true }),
  ).toBeVisible();
});

test("panel laga live lain: di samping player di desktop, di bawahnya di HP", async ({
  page,
}, testInfo) => {
  await stubEmbeds(page);
  await page.goto(`/match/${LIVE_ID}`);
  const panel = page.getByRole("region", { name: "Laga live lain" });
  await expect(panel.getByRole("article")).toHaveCount(1);

  const player = (await page.locator("iframe").boundingBox())!;
  const box = (await panel.boundingBox())!;
  if (testInfo.project.name === "mobile") {
    expect(box.y).toBeGreaterThan(player.y + player.height);
  } else {
    expect(box.x).toBeGreaterThan(player.x + player.width);
  }
});
