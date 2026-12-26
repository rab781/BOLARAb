import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetEnvForTests } from "@/lib/env";
import { recordRemaining } from "@/lib/quota";
import { FINISHED_ID, LIVE_ID, UPCOMING_ID } from "@/tests/fixture-ids";
import { SPORTSRC_URL } from "@/tests/msw/handlers";
import { server } from "@/tests/msw/server";

import { GET } from "./route";

// 06:00 UTC = 13:00 WIB, 9 Des 2026. Hanya Date yang dipalsukan agar MSW/fetch tetap jalan.
const NOW = new Date("2026-12-09T06:00:00Z");

const get = (query: string) => GET(new Request(`http://localhost/api/matches${query}`));
const ids = (body: { data: { matches: { id: string }[] }[] }) =>
  body.data.flatMap((g) => g.matches.map((m) => m.id));

function useLiveMode() {
  vi.stubEnv("SPORTSRC_MODE", "live");
  vi.stubEnv("SPORTSRC_API_KEY", "kunci-uji-123");
  resetEnvForTests();
  const calls: URL[] = [];
  server.events.on("request:start", ({ request }) => {
    if (request.url.startsWith(SPORTSRC_URL)) calls.push(new URL(request.url));
  });
  return calls;
}

describe("GET /api/matches", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });

  it("mengembalikan daftar liga + laga live dengan bentuk api-standards §3", async () => {
    const res = await get("?status=live");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("CDN-Cache-Control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=30",
    );
    expect(body.meta).toMatchObject({ stale: false, quotaLow: false });
    expect(body.data[0].league).toMatchObject({ name: "UEFA Champions League", isLocked: false });
    expect(body.data[0].matches[0]).toMatchObject({ id: LIVE_ID, status: "inprogress" });
  });

  it("CDN hanya menyimpan sisa masa segar; data basi tidak di-cache CDN", async () => {
    await get("?status=live");

    vi.setSystemTime(NOW.getTime() + 200_000); // 200 dtk kemudian: sisa segar 100 dtk
    expect((await get("?status=live")).headers.get("CDN-Cache-Control")).toBe(
      "public, s-maxage=100, stale-while-revalidate=30",
    );

    vi.setSystemTime(NOW.getTime() + 301_000); // lewat TTL: disajikan basi, pembaruan di latar
    const stale = await get("?status=live");
    expect((await stale.json()).meta.stale).toBe(true);
    expect(stale.headers.get("Cache-Control")).toBe("no-store");
    expect(stale.headers.get("CDN-Cache-Control")).toBeNull();
  });

  it("jadwal hari WIB: laga 19:00–20:00 UTC tanggal 9 masuk tanggal 10 WIB", async () => {
    const today = await (await get("?status=upcoming&date=2026-12-09")).json();
    const tomorrow = await (await get("?status=upcoming&date=2026-12-10")).json();

    expect(ids(today)).not.toContain(UPCOMING_ID);
    expect(ids(tomorrow)).toContain(UPCOMING_ID);
  });

  it("hasil hari WIB: laga 03:00 UTC tanggal 9 masuk tanggal 9 WIB", async () => {
    const body = await (await get("?status=finished")).json();
    expect(ids(body)).toEqual([FINISHED_ID]);
  });

  it.each([["?status=foo"], [""], ["?status=live&date=2020-01-01"], ["?status=live&date=kemarin"]])(
    "query tidak valid %s → 400 INVALID_QUERY",
    async (query) => {
      const res = await get(query);
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("INVALID_QUERY");
    },
  );

  it("live dipanggil tanpa date", async () => {
    const calls = useLiveMode();

    await get("?status=live");

    expect(calls).toHaveLength(1);
    expect(calls[0]!.searchParams.get("status")).toBe("inprogress");
    expect(calls[0]!.searchParams.has("date")).toBe(false);
  });

  it("satu hari WIB mengambil dua tanggal UTC, lalu semuanya dari cache", async () => {
    const calls = useLiveMode();

    await get("?status=upcoming&date=2026-12-10");
    await get("?status=upcoming&date=2026-12-10");

    expect(calls.map((u) => u.searchParams.get("date")).sort()).toEqual([
      "2026-12-09",
      "2026-12-10",
    ]);
    expect(calls.every((u) => u.searchParams.get("status") === "notstarted")).toBe(true);
  });

  it("tanggal UTC yang sama dipakai bersama oleh hari WIB yang bersebelahan", async () => {
    const calls = useLiveMode();

    await get("?status=upcoming&date=2026-12-10"); // UTC 9 + 10
    await get("?status=upcoming&date=2026-12-11"); // UTC 10 (cache) + 11

    expect(calls).toHaveLength(3);
  });

  it("upstream 500 tanpa cache → 502 UPSTREAM_ERROR", async () => {
    useLiveMode();
    server.use(http.get(SPORTSRC_URL, () => HttpResponse.json({}, { status: 500 })));

    const res = await get("?status=live");

    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatchObject({ code: "UPSTREAM_ERROR", retryable: true });
  });

  it("kuota habis tanpa cache → 503 QUOTA_EXHAUSTED tanpa memanggil upstream", async () => {
    const calls = useLiveMode();
    recordRemaining(0);

    const res = await get("?status=finished");

    expect(res.status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it("kuota habis dengan cache → 200 dari cache", async () => {
    useLiveMode();
    await get("?status=live");
    recordRemaining(0);

    const res = await get("?status=live");

    expect(res.status).toBe(200);
    expect((await res.json()).meta.quotaLow).toBe(true);
  });
});
