import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { ApiError, fetchApi, isPermanentError } from "@/lib/api-client";
import { server } from "@/tests/msw/server";

const URL_BASE = "http://localhost/api/matches";

describe("fetchApi", () => {
  it("mengembalikan data dan meta", async () => {
    server.use(
      http.get(URL_BASE, () =>
        HttpResponse.json({ data: [1], meta: { cachedAt: "x", stale: false, quotaLow: false } }),
      ),
    );
    const result = await fetchApi<number[]>(URL_BASE);
    expect(result.data).toEqual([1]);
  });

  it("melempar ApiError dengan kode dari server", async () => {
    server.use(
      http.get(URL_BASE, () =>
        HttpResponse.json(
          { error: { code: "MATCH_LOCKED", message: "Tidak tersedia", retryable: false } },
          { status: 404 },
        ),
      ),
    );
    const error = await fetchApi(URL_BASE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "MATCH_LOCKED", status: 404, message: "Tidak tersedia" });
    expect(isPermanentError(error)).toBe(true);
  });

  it("memakai pesan umum jika body error tidak terbaca", async () => {
    server.use(http.get(URL_BASE, () => new HttpResponse("oops", { status: 500 })));
    await expect(fetchApi(URL_BASE)).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
  });

  it("memetakan kegagalan jaringan ke NETWORK_ERROR yang bisa dicoba ulang", async () => {
    server.use(http.get(URL_BASE, () => HttpResponse.error()));
    const error = await fetchApi(URL_BASE).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "NETWORK_ERROR", status: 0 });
    expect(isPermanentError(error)).toBe(false);
  });
});
