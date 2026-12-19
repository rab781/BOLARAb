import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";

import { resetCacheForTests } from "@/lib/cache";
import { resetEnvForTests } from "@/lib/env";
import { resetQuotaForTests } from "@/lib/quota";
import { resetServerInitForTests } from "@/lib/server-init";

import { server } from "./msw/server";

// Pengaman kuota: request ke host yang tidak di-mock menggagalkan tes (testing-standards.md §5.1).
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterAll(() => server.close());

beforeEach(async () => {
  vi.unstubAllEnvs();
  vi.stubEnv("SPORTSRC_MODE", "fixtures");
  vi.stubEnv("CACHE_DRIVER", "memory");
  vi.stubEnv("CACHE_PREFIX", "test:");
  resetEnvForTests();
  resetServerInitForTests();
  resetQuotaForTests();
  await resetCacheForTests();
});

afterEach(() => {
  // globals: false → Testing Library tidak mendaftarkan cleanup otomatis.
  cleanup();
  server.resetHandlers();
  server.events.removeAllListeners();
  vi.useRealTimers();
});
