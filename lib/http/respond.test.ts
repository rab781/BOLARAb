import { describe, expect, it } from "vitest";

import { recordRemaining } from "@/lib/quota";
import {
  NotFoundError,
  PremiumOnlyError,
  QuotaExhaustedError,
  UpstreamError,
  UpstreamTimeoutError,
} from "@/lib/sportsrc/errors";

import { errorToResponse, fail, ok } from "./respond";

const meta = { cachedAt: "2026-12-09T12:00:00.000Z", stale: false };

describe("ok()", () => {
  it("membungkus data dengan meta dan header cache CDN", async () => {
    const res = ok([1], meta, { ttlSeconds: 300 });
    expect(res.status).toBe(200);
    // Browser tidak boleh melihat stale-while-revalidate: polling jadi menerima salinan basi.
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=0");
    expect(res.headers.get("CDN-Cache-Control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=30",
    );
    expect(await res.json()).toEqual({
      data: [1],
      meta: { ...meta, quotaLow: false, quotaExhausted: false },
    });
  });

  it("tanpa TTL → no-store", () => {
    const { headers } = ok({}, meta);
    expect(headers.get("Cache-Control")).toBe("no-store");
    expect(headers.get("CDN-Cache-Control")).toBeNull();
  });

  it("menandai quotaLow saat sisa kuota < 100", async () => {
    recordRemaining(10);
    const body = await ok({}, meta).json();
    expect(body.meta.quotaLow).toBe(true);
  });
});

describe("fail()", () => {
  it("berbentuk { error } dengan retryable sesuai kode", async () => {
    const res = fail("RATE_LIMITED", "pelan-pelan", 429, { retryAfterSeconds: 30 });
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      error: { code: "RATE_LIMITED", message: "pelan-pelan", retryable: true },
    });
  });
});

describe("errorToResponse()", () => {
  it.each([
    [new NotFoundError("x"), 404, "MATCH_NOT_FOUND"],
    [new PremiumOnlyError("x"), 404, "MATCH_LOCKED"],
    [new QuotaExhaustedError("x"), 503, "QUOTA_EXHAUSTED"],
    [new UpstreamTimeoutError("x"), 504, "UPSTREAM_TIMEOUT"],
    [new UpstreamError("rahasia upstream"), 502, "UPSTREAM_ERROR"],
    [new Error("bug"), 500, "INTERNAL_ERROR"],
  ])("%o → HTTP %i %s", async (error, status, code) => {
    const res = errorToResponse(error);
    const body = await res.json();
    expect(res.status).toBe(status);
    expect(body.error.code).toBe(code);
    expect(JSON.stringify(body)).not.toContain("rahasia upstream");
  });

  it("503 kuota habis menyertakan Retry-After sampai reset", () => {
    const res = errorToResponse(new QuotaExhaustedError("x"));
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});
