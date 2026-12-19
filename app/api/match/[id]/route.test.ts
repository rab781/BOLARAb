import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { resetEnvForTests } from "@/lib/env";
import { LIVE_HT_ID, LIVE_ID, LOCKED_LIVE_ID, UPCOMING_ID } from "@/tests/fixture-ids";
import { SPORTSRC_URL } from "@/tests/msw/handlers";
import { server } from "@/tests/msw/server";

import { GET } from "./route";

const get = (id: string) =>
  GET(new Request(`http://localhost/api/match/${id}`), { params: Promise.resolve({ id }) });

describe("GET /api/match/[id]", () => {
  it("mengembalikan detail + sumber stream", async () => {
    const res = await get(LIVE_HT_ID);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data).toMatchObject({
      id: LIVE_HT_ID,
      title: "Slovan Bratislava vs Shakhtar Donetsk",
      status: "inprogress",
    });
    expect(body.data.sources).toHaveLength(3);
    expect(body.data.sources[0]).toMatchObject({ hd: true, label: "Stream 1" });
    expect(body.data.sourcesExpireAt).toEqual(expect.any(String));
    // Link stream berlaku ±5 menit: jangan di-cache CDN sama sekali
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("laga belum mulai → sources kosong", async () => {
    const body = await (await get(UPCOMING_ID)).json();
    expect(body.data.sources).toEqual([]);
    expect(body.data.sourcesExpireAt).toBeNull();
  });

  it("menerima id asli SportSRC yang panjang (±68 karakter)", async () => {
    expect((await get(LIVE_ID)).status).toBe(200);
    expect((await get("a".repeat(128))).status).toBe(404);
  });

  it.each([["a b"], ["../etc"], ["x".repeat(129)]])("id tidak valid %s → 400", async (id) => {
    expect((await get(id)).status).toBe(400);
  });

  it("id tak dikenal → 404 MATCH_NOT_FOUND", async () => {
    const res = await get("999");
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("MATCH_NOT_FOUND");
  });

  it("menyembunyikan sumber dari host di luar EMBED_HOSTS", async () => {
    vi.stubEnv("EMBED_HOSTS", "host-resmi.test");
    resetEnvForTests();

    const body = await (await get(LIVE_ID)).json();

    expect(body.data.sources).toEqual([]);
  });

  it("upstream 403 (kompetisi terkunci) → 404 MATCH_LOCKED", async () => {
    vi.stubEnv("SPORTSRC_MODE", "live");
    vi.stubEnv("SPORTSRC_API_KEY", "kunci-uji-123");
    resetEnvForTests();
    server.use(http.get(SPORTSRC_URL, () => HttpResponse.json({}, { status: 403 })));

    const res = await get(LOCKED_LIVE_ID);

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("MATCH_LOCKED");
  });

  it("mode fixtures: laga di liga terkunci → 404 MATCH_LOCKED seperti API asli", async () => {
    const res = await get(LOCKED_LIVE_ID);

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("MATCH_LOCKED");
  });

  it("404 diingat 10 menit: id yang sama tidak memanggil upstream lagi", async () => {
    vi.stubEnv("SPORTSRC_MODE", "live");
    vi.stubEnv("SPORTSRC_API_KEY", "kunci-uji-123");
    resetEnvForTests();
    let calls = 0;
    server.use(
      http.get(SPORTSRC_URL, () => {
        calls += 1;
        return HttpResponse.json({}, { status: 404 });
      }),
    );

    expect((await get("tidak-ada")).status).toBe(404);
    const again = await get("tidak-ada");
    expect(again.status).toBe(404);
    expect((await again.json()).error.code).toBe("MATCH_NOT_FOUND");
    expect(calls).toBe(1);
  });

  it("request lintas situs ditolak 403", async () => {
    const res = await GET(
      new Request(`http://localhost/api/match/${LIVE_ID}`, {
        headers: { "sec-fetch-site": "cross-site" },
      }),
      { params: Promise.resolve({ id: LIVE_ID }) },
    );
    expect(res.status).toBe(403);
  });
});
