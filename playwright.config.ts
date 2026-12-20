import { defineConfig, devices } from "@playwright/test";

// E2E memakai SPORTSRC_MODE=fixtures: nol panggilan upstream (testing-standards.md §6).
// E2E_PORT: pakai port lain bila 3100 sudah dipakai program lain di mesin ini.
const PORT = Number(process.env.E2E_PORT ?? 3100);

// Lokal: pakai Microsoft Edge yang sudah terpasang (unduhan browser Playwright bisa gagal di
// jaringan tertentu). CI: browser bawaan Playwright. Set PW_BUNDLED=1 untuk memaksa bawaan.
const useBundled = !!process.env.CI || !!process.env.PW_BUNDLED;
const channel = useBundled ? undefined : "msedge";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // Lebih dari 2 browser paralel membuat laptop dev kewalahan dan tes desktop timeout.
  workers: 2,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    timezoneId: "Asia/Jakarta",
    locale: "id-ID",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], channel, viewport: { width: 1280, height: 800 } },
    },
    {
      name: "mobile",
      // Viewport & sentuh iPhone 13. Lokal di-emulasi dengan Edge; WebKit asli dipakai di CI.
      use: useBundled
        ? { ...devices["iPhone 13"] }
        : { ...devices["iPhone 13"], defaultBrowserType: "chromium", channel },
    },
  ],
  webServer: {
    command: `npm run build && npx next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      SPORTSRC_MODE: "fixtures",
      CACHE_DRIVER: "memory",
      CACHE_PREFIX: "e2e:",
    },
  },
});
