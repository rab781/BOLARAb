import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetEnvForTests } from "@/lib/env";
import { getRemaining } from "@/lib/quota";
import { SPORTSRC_URL } from "@/tests/msw/handlers";
import { server } from "@/tests/msw/server";

import { getAccount, getDetail, getMatches } from "./client";
import { NotFoundError, PremiumOnlyError, UpstreamError, UpstreamTimeoutError } from "./errors";

describe("klien SportSRC (mode live, upstream di-mock MSW)", () => {
  beforeEach(() => {
    vi.stubEnv("SPORTSRC_MODE", "live");
    vi.stubEnv("SPORTSRC_API_KEY", "kunci-uji-123");
    resetEnvForTests();
  });

  it("mengirim key lewat header X-API-KEY, bukan query string", async () => {
    let captured: Request | undefined;
    server.use(
      http.get(SPORTSRC_URL, ({ request }) => {
        captured = request;
        return HttpResponse.json({ success: true, data: [] });
      }),
    );

    await getMatches({ status: "inprogress", date: "2026-12-09" });

    expect(captured!.headers.get("X-API-KEY")).toBe("kunci-uji-123");
    const url = new URL(captured!.url);
    expect(url.searchParams.get("api_key")).toBeNull();
    expect(Object.fromEntries(url.searchParams)).toEqual({
      type: "matches",
      sport: "football",
      status: "inprogress",
      date: "2026-12-09",
    });
  });

  it("mencatat sisa kuota dari header X-RateLimit-Remaining", async () => {
    await getMatches({ status: "inprogress", date: "2026-12-09" });
    expect(getRemaining()).toBe(900);
  });

  it("mengembalikan detail yang sudah divalidasi", async () => {
    const detail = await getDetail("1001");
    expect(detail.data.sources).toHaveLength(3);
  });

  it("mengembalikan info akun", async () => {
    const account = await getAccount();
    expect(account.data.plan).toBe("FREE");
  });

  it.each([
    [403, PremiumOnlyError],
    [404, NotFoundError],
    [500, UpstreamError],
  ])("HTTP %i → %o", async (status, ErrorClass) => {
    server.use(http.get(SPORTSRC_URL, () => HttpResponse.json({ success: false }, { status })));
    await expect(getDetail("1")).rejects.toBeInstanceOf(ErrorClass);
  });

  it("respons yang tidak sesuai schema → UpstreamError", async () => {
    server.use(http.get(SPORTSRC_URL, () => HttpResponse.json({ success: true, data: "x" })));
    await expect(getMatches({ status: "inprogress", date: "2026-12-09" })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it("respons bukan JSON → UpstreamError", async () => {
    server.use(http.get(SPORTSRC_URL, () => new HttpResponse("<html>", { status: 200 })));
    await expect(getDetail("1")).rejects.toBeInstanceOf(UpstreamError);
  });

  it("jaringan gagal → UpstreamError", async () => {
    server.use(http.get(SPORTSRC_URL, () => HttpResponse.error()));
    await expect(getDetail("1")).rejects.toBeInstanceOf(UpstreamError);
  });

  it("lebih dari 8 detik → UpstreamTimeoutError", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.timeout(20));
    server.use(
      http.get(SPORTSRC_URL, async () => {
        await delay(200);
        return HttpResponse.json({});
      }),
    );

    await expect(getDetail("1")).rejects.toBeInstanceOf(UpstreamTimeoutError);
    timeout.mockRestore();
  });
});

describe("klien SportSRC (mode fixtures)", () => {
  it("tidak menyentuh jaringan", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const result = await getMatches({ status: "inprogress", date: "2026-12-09" });
    expect(result.data.length).toBeGreaterThan(0);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
