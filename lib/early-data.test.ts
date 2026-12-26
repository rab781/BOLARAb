// @vitest-environment jsdom

import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { matchDetailPath, matchesPath } from "@/lib/api-paths";
import { takeEarlyResponse } from "@/lib/early-data";
import { DATE_PARAM } from "@/lib/league-filter";

const SCRIPT = readFileSync("public/early-data.js", "utf8");

/** Jalankan public/early-data.js di alamat tertentu; mengembalikan alamat yang diminta. */
function runScript(url: string, respond = () => Promise.resolve(new Response("{}"))) {
  window.history.replaceState(null, "", url);
  const fetchMock = vi.fn<(path: string) => Promise<Response>>(respond);
  new Function("fetch", SCRIPT)(fetchMock);
  return fetchMock.mock.calls.map(([path]) => path);
}

afterEach(() => {
  vi.useRealTimers();
  delete window.__bolarabEarlyData;
  window.history.replaceState(null, "", "/");
});

describe("public/early-data.js", () => {
  it("meminta alamat yang sama dengan hooks", () => {
    expect(runScript("/")).toEqual([matchesPath("live"), matchesPath("upcoming")]);
    expect(runScript("/jadwal")).toEqual([matchesPath("upcoming")]);
    expect(runScript("/hasil?liga=x")).toEqual([matchesPath("finished")]);
    expect(runScript("/match/abc-1")).toEqual([matchDetailPath("abc-1")]);
  });

  it("tidak meminta apa pun di halaman lain atau dengan ?tanggal", () => {
    expect(runScript("/favorit")).toEqual([]);
    expect(runScript(`/jadwal?${DATE_PARAM}=2026-12-27`)).toEqual([]);
    expect(runScript(`/hasil?${DATE_PARAM}=2026-12-20`)).toEqual([]);
  });
});

describe("takeEarlyResponse", () => {
  it("memberi hasil sekali saja, agar polling meminta data baru", async () => {
    runScript("/jadwal");
    expect(await takeEarlyResponse(matchesPath("upcoming"))).toBeInstanceOf(Response);
    expect(await takeEarlyResponse(matchesPath("upcoming"))).toBeNull();
  });

  it("null bila gagal, error server, atau sudah basi", async () => {
    runScript("/jadwal", () => Promise.reject(new TypeError("offline")));
    expect(await takeEarlyResponse(matchesPath("upcoming"))).toBeNull();

    runScript("/jadwal", () => Promise.resolve(new Response("{}", { status: 503 })));
    expect(await takeEarlyResponse(matchesPath("upcoming"))).toBeNull();

    vi.useFakeTimers({ toFake: ["Date"] });
    runScript("/jadwal");
    vi.setSystemTime(Date.now() + 11_000);
    expect(await takeEarlyResponse(matchesPath("upcoming"))).toBeNull();
  });
});
