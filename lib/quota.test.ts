import { describe, expect, it } from "vitest";

import {
  canCallUpstream,
  getRemaining,
  isQuotaExhausted,
  isQuotaLow,
  recordRemaining,
  ttlMultiplier,
} from "./quota";

const NOON = Date.parse("2026-12-09T12:00:00Z");

describe("quota", () => {
  it("belum diketahui → pengali 1 dan upstream boleh dipanggil", () => {
    expect(getRemaining(NOON)).toBeNull();
    expect(ttlMultiplier(NOON)).toBe(1);
    expect(canCallUpstream("other", NOON)).toBe(true);
  });

  it("sisa normal → pengali 1", () => {
    recordRemaining(500, NOON);
    expect(ttlMultiplier(NOON)).toBe(1);
    expect(isQuotaLow(NOON)).toBe(false);
  });

  it("sisa < 100 → pengali 2 dan ditandai menipis", () => {
    recordRemaining(99, NOON);
    expect(ttlMultiplier(NOON)).toBe(2);
    expect(isQuotaLow(NOON)).toBe(true);
  });

  it("sisa < 50 → hanya live dan detail yang boleh ke upstream", () => {
    recordRemaining(49, NOON);
    expect(canCallUpstream("live", NOON)).toBe(true);
    expect(canCallUpstream("detail", NOON)).toBe(true);
    expect(canCallUpstream("other", NOON)).toBe(false);
  });

  it("sisa 0 → berhenti total", () => {
    recordRemaining(0, NOON);
    expect(isQuotaExhausted(NOON)).toBe(true);
    expect(ttlMultiplier(NOON)).toBe(Number.POSITIVE_INFINITY);
    expect(canCallUpstream("live", NOON)).toBe(false);
  });

  it("direset otomatis saat pergantian hari UTC (07:00 WIB)", () => {
    recordRemaining(0, NOON);
    const nextDay = Date.parse("2026-12-10T00:00:01Z");
    expect(getRemaining(nextDay)).toBeNull();
    expect(canCallUpstream("other", nextDay)).toBe(true);
  });

  it("mengabaikan nilai bukan angka", () => {
    recordRemaining(Number.NaN, NOON);
    expect(getRemaining(NOON)).toBeNull();
  });
});
