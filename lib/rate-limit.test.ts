import { describe, expect, it, vi } from "vitest";

import {
  clientId,
  configureRateLimiter,
  createMemoryRateLimiter,
  guardApiRequest,
} from "@/lib/rate-limit";

const req = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/matches?status=live", { headers });

describe("guardApiRequest", () => {
  it("menolak request lintas situs dengan 403 FORBIDDEN", async () => {
    configureRateLimiter(createMemoryRateLimiter(), "garam");
    const res = await guardApiRequest(req({ "sec-fetch-site": "cross-site" }));
    expect(res?.status).toBe(403);
    expect((await res!.json()).error.code).toBe("FORBIDDEN");
  });

  it("mengizinkan same-origin dan request tanpa header Sec-Fetch-Site", async () => {
    configureRateLimiter(createMemoryRateLimiter(), "garam");
    expect(await guardApiRequest(req({ "sec-fetch-site": "same-origin" }))).toBeNull();
    expect(await guardApiRequest(req())).toBeNull();
  });

  it("melewati batas → 429 RATE_LIMITED dengan Retry-After", async () => {
    configureRateLimiter(createMemoryRateLimiter(2), "garam");
    const ip = { "x-forwarded-for": "203.0.113.7, 10.0.0.1" };
    expect(await guardApiRequest(req(ip))).toBeNull();
    expect(await guardApiRequest(req(ip))).toBeNull();
    const res = await guardApiRequest(req(ip));
    expect(res?.status).toBe(429);
    expect(Number(res!.headers.get("retry-after"))).toBeGreaterThan(0);
    // IP lain tidak terpengaruh
    expect(await guardApiRequest(req({ "x-forwarded-for": "198.51.100.1" }))).toBeNull();
  });

  it("limiter gagal (Redis mati) → request tetap diizinkan", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    configureRateLimiter({ limit: () => Promise.reject(new Error("down")) }, "garam");
    expect(await guardApiRequest(req())).toBeNull();
  });
});

describe("createMemoryRateLimiter", () => {
  it("jendela geser: kuota kembali setelah jendela lewat", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse("2026-12-09T12:00:00Z"));
    const limiter = createMemoryRateLimiter(1, 60_000);
    expect((await limiter.limit("a")).success).toBe(true);
    expect((await limiter.limit("a")).success).toBe(false);
    vi.setSystemTime(Date.parse("2026-12-09T12:01:01Z"));
    expect((await limiter.limit("a")).success).toBe(true);
  });
});

describe("clientId", () => {
  it("tidak memuat IP mentah dan berganti tiap hari", () => {
    configureRateLimiter(createMemoryRateLimiter(), "garam");
    const r = req({ "x-forwarded-for": "203.0.113.7" });
    const today = clientId(r, Date.parse("2026-12-09T12:00:00Z"));
    expect(today).not.toContain("203.0.113.7");
    expect(today).toHaveLength(32);
    expect(clientId(r, Date.parse("2026-12-10T12:00:00Z"))).not.toBe(today);
  });
});
