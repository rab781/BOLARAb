import { LIVE_ID } from "@/tests/fixture-ids";

import { expect, test } from "./test";

for (const [path, api] of [
  ["/", "/api/matches?status=live"],
  ["/jadwal", "/api/matches?status=upcoming"],
  [`/match/${LIVE_ID}`, `/api/match/${LIVE_ID}`],
] as const) {
  test(`data ${path.replace(LIVE_ID, "[id]")} diminta lebih awal dan hanya sekali`, async ({
    page,
  }) => {
    const requested: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/")) requested.push(url.pathname + url.search);
    });
    await page.goto(path);
    // Bukan "Memuat Stream …": embed fixtures tidak pernah selesai dimuat di jaringan tertentu.
    await expect(page.getByRole("status").filter({ hasText: /Memuat (daftar )?laga/ })).toHaveCount(
      0,
    );
    await page.waitForLoadState("networkidle");
    expect(requested.filter((url) => url === api)).toHaveLength(1);
    // Kosong = permintaan awal dari public/early-data.js dipakai oleh aplikasi.
    expect(await page.evaluate(() => window.__bolarabEarlyData)).toEqual({});
  });
}
