import { describe, expect, it, vi } from "vitest";

import {
  canCallUpstream,
  configureQuotaStore,
  getRemaining,
  isQuotaExhausted,
  isQuotaLow,
  type QuotaState,
  type QuotaStore,
  recordRemaining,
  syncQuota,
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

describe("penyimpanan kuota bersama", () => {
  function memoryStore(initial: QuotaState | null) {
    let saved = initial;
    return {
      store: {
        load: vi.fn(async () => saved),
        save: vi.fn(async (next: QuotaState) => {
          saved = next;
        }),
      } satisfies QuotaStore,
      current: () => saved,
    };
  }

  it("menyimpan nilai baru ke penyimpanan", async () => {
    const { store, current } = memoryStore(null);
    configureQuotaStore(store);
    recordRemaining(700, NOON);
    await vi.waitFor(() => expect(current()).toEqual({ remaining: 700, utcDay: "2026-12-09" }));
  });

  it("memakai nilai terkecil dari penyimpanan untuk hari yang sama", async () => {
    // Instance ini terakhir melihat 500; instance lain sudah menulis 300 ke Redis.
    recordRemaining(500, NOON);
    const { store } = memoryStore({ remaining: 300, utcDay: "2026-12-09" });
    configureQuotaStore(store);
    await syncQuota(NOON);
    expect(getRemaining(NOON)).toBe(300);
  });

  it("mengabaikan nilai hari kemarin dan nilai yang lebih besar", async () => {
    const { store } = memoryStore({ remaining: 900, utcDay: "2026-12-08" });
    configureQuotaStore(store);
    await syncQuota(NOON);
    expect(getRemaining(NOON)).toBeNull();
  });

  it("membaca penyimpanan paling sering sekali per 30 detik", async () => {
    const { store } = memoryStore({ remaining: 300, utcDay: "2026-12-09" });
    configureQuotaStore(store);
    await syncQuota(NOON);
    await syncQuota(NOON + 10_000);
    expect(store.load).toHaveBeenCalledTimes(1);
    await syncQuota(NOON + 31_000);
    expect(store.load).toHaveBeenCalledTimes(2);
  });

  it("penyimpanan gagal dibaca: request tetap jalan dengan nilai memori", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    configureQuotaStore({
      load: async () => Promise.reject(new Error("down")),
      save: async () => {},
    });
    recordRemaining(400, NOON);
    await syncQuota(NOON);
    expect(getRemaining(NOON)).toBe(400);
  });
});
