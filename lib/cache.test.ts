import { beforeEach, describe, expect, it, vi } from "vitest";

import { cached, configureCache, createMemoryStore } from "./cache";
import { QuotaExhaustedError } from "./sportsrc/errors";

describe("cached()", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
  });

  it("memanggil fetcher sekali untuk 20 permintaan bersamaan (single-flight)", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true });

    await Promise.all(Array.from({ length: 20 }, () => cached("k", 60, fetcher)));

    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("menyajikan dari cache selama masih segar", async () => {
    const fetcher = vi.fn().mockResolvedValue("nilai");
    await cached("k", 60, fetcher);

    vi.advanceTimersByTime(59_000);
    const result = await cached("k", 60, fetcher);

    expect(result).toEqual({
      value: "nilai",
      stale: false,
      cachedAt: "2026-12-09T12:00:00.000Z",
      freshUntil: Date.parse("2026-12-09T12:01:00.000Z"),
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("menyajikan data basi dan memperbarui di latar setelah TTL lewat", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce("lama").mockResolvedValueOnce("baru");
    await cached("k", 60, fetcher);

    vi.advanceTimersByTime(61_000);
    const result = await cached("k", 60, fetcher);

    expect(result.value).toBe("lama");
    expect(result.stale).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);

    await vi.waitFor(async () => expect((await cached("k", 60, fetcher)).value).toBe("baru"));
  });

  it("tetap menyajikan data lama jika pembaruan di latar gagal", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce("lama").mockRejectedValueOnce(new Error("mati"));
    await cached("k", 60, fetcher);
    vi.advanceTimersByTime(61_000);

    const first = await cached("k", 60, fetcher);
    await Promise.resolve();
    const second = await cached("k", 60, fetcher);

    expect(first.value).toBe("lama");
    expect(second.value).toBe("lama");
  });

  it("serveStale=false menunggu data baru setelah TTL lewat", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce("lama").mockResolvedValueOnce("baru");
    await cached("k", 60, fetcher);
    vi.advanceTimersByTime(61_000);

    const result = await cached("k", 60, fetcher, { serveStale: false });

    expect(result).toMatchObject({ value: "baru", stale: false });
  });

  it("serveStale=false memakai data lama bila pembaruan gagal", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce("lama").mockRejectedValueOnce(new Error("mati"));
    await cached("k", 60, fetcher);
    vi.advanceTimersByTime(61_000);

    const result = await cached("k", 60, fetcher, { serveStale: false });

    expect(result).toMatchObject({ value: "lama", stale: true });
  });

  it("meneruskan error fetcher jika belum ada cache", async () => {
    await expect(cached("k", 60, () => Promise.reject(new Error("mati")))).rejects.toThrow("mati");
  });

  it("menghitung TTL dari nilai jika TTL berupa fungsi", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ttl: 10 });
    await cached("k", (value: { ttl: number }) => value.ttl, fetcher);

    vi.advanceTimersByTime(11_000);
    const result = await cached("k", (value: { ttl: number }) => value.ttl, fetcher);

    expect(result.stale).toBe(true);
  });

  it("tidak memanggil fetcher saat allowFetch=false dan menyajikan cache basi", async () => {
    const fetcher = vi.fn().mockResolvedValue("lama");
    await cached("k", 60, fetcher);
    vi.advanceTimersByTime(61_000);

    const result = await cached("k", 60, fetcher, { allowFetch: false });

    expect(result).toMatchObject({ value: "lama", stale: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("melempar QuotaExhaustedError saat allowFetch=false dan cache kosong", async () => {
    await expect(cached("k", 60, vi.fn(), { allowFetch: false })).rejects.toBeInstanceOf(
      QuotaExhaustedError,
    );
  });

  it("TTL tak hingga membuat data tidak pernah basi", async () => {
    const fetcher = vi.fn().mockResolvedValue("x");
    await cached("k", Number.POSITIVE_INFINITY, fetcher);
    vi.advanceTimersByTime(10 * 86_400_000);

    expect((await cached("k", 60, fetcher)).stale).toBe(false);
  });

  it("memakai prefix kunci dari konfigurasi", async () => {
    const store = createMemoryStore();
    configureCache({ store, prefix: "prod:" });

    await cached("k", 60, () => Promise.resolve(1));

    expect(await store.get("prod:k")).toBeDefined();
    expect(await store.get("k")).toBeUndefined();
  });
});
