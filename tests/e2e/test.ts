import { randomInt } from "node:crypto";

import { test as base } from "@playwright/test";

/**
 * Setiap tes memakai IP pengunjung sendiri. Tanpa ini semua tes berbagi satu IP dan bersama-sama
 * melewati batas 60 request/menit di /api/* (lib/rate-limit.ts), lalu gagal dengan 429.
 */
export const test = base.extend({
  // Playwright mewajibkan pola destructuring, walau kosong.
  extraHTTPHeaders: async ({}, provide) => {
    await provide({
      "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
    });
  },
});

export { expect, type Page } from "@playwright/test";
