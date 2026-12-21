import { describe, expect, it } from "vitest";

import detailJson from "@/fixtures/detail.json";
import detailNoSourcesJson from "@/fixtures/detail-no-sources.json";
import inprogressJson from "@/fixtures/matches-inprogress.json";
import notstartedJson from "@/fixtures/matches-notstarted.json";
import { makeMatchDetail } from "@/tests/factories/match";
import { DETAIL_EXPIRES_AT, LIVE_ID, LOCKED_LIVE_ID } from "@/tests/fixture-ids";

import {
  detailTtlSeconds,
  normalizeStatus,
  safeColor,
  safeHttpsUrl,
  slugify,
  text,
  toLeagueGroups,
  toMatchDetail,
  unixToIso,
} from "./mappers";
import { upstreamDetailResponseSchema, upstreamMatchesResponseSchema } from "./schemas";

const inprogress = upstreamMatchesResponseSchema.parse(inprogressJson);
const notstarted = upstreamMatchesResponseSchema.parse(notstartedJson);
const detail = upstreamDetailResponseSchema.parse(detailJson);

describe("helper keamanan & format", () => {
  it("hanya menerima URL https", () => {
    expect(safeHttpsUrl("https://cdn.test/a.png")).toBe("https://cdn.test/a.png");
    expect(safeHttpsUrl("http://cdn.test/a.png")).toBeNull();
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpsUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(safeHttpsUrl("bukan url")).toBeNull();
    expect(safeHttpsUrl(null)).toBeNull();
  });

  it("menerapkan allowlist host termasuk subdomain", () => {
    const hosts = ["embed.test"];
    expect(safeHttpsUrl("https://embed.test/x", hosts)).not.toBeNull();
    expect(safeHttpsUrl("https://a.embed.test/x", hosts)).not.toBeNull();
    expect(safeHttpsUrl("https://evil.test/x", hosts)).toBeNull();
    expect(safeHttpsUrl("https://embed.test.evil.com/x", hosts)).toBeNull();
  });

  it("hanya menerima warna hex 6 digit", () => {
    expect(safeColor("#ef0107")).toBe("#EF0107");
    expect(safeColor("EF0107")).toBe("#EF0107");
    expect(safeColor("red; background:url(x)")).toBeNull();
    expect(safeColor("#FFF")).toBeNull();
  });

  it("memotong teks panjang dan membuang teks kosong", () => {
    expect(text("  ")).toBeNull();
    expect(text("a".repeat(200))).toHaveLength(120);
  });

  it("mengubah Unix detik maupun milidetik ke ISO UTC", () => {
    expect(unixToIso(1765283400)).toBe("2025-12-09T12:30:00.000Z");
    expect(unixToIso(1765283400000)).toBe("2025-12-09T12:30:00.000Z");
  });

  it("membuat slug tanpa aksen", () => {
    expect(slugify("Spain LaLiga")).toBe("spain-laliga");
    expect(slugify("Bayern München")).toBe("bayern-munchen");
  });

  it("menormalkan variasi status upstream", () => {
    expect(normalizeStatus("live")).toBe("inprogress");
    expect(normalizeStatus("ended")).toBe("finished");
    expect(normalizeStatus("not_started")).toBe("notstarted");
    expect(normalizeStatus("cancelled")).toBe("canceled");
    expect(normalizeStatus("aneh")).toBe("notstarted");
  });
});

describe("toLeagueGroups()", () => {
  it("memetakan liga dan laga asli ke tipe domain", () => {
    const groups = toLeagueGroups(inprogress);
    const first = groups[0]!;

    expect(first.league).toMatchObject({
      slug: "world-uefa-champions-league",
      name: "UEFA Champions League",
      isLocked: false,
    });
    expect(first.league.logo).toMatch(/^https:\/\/img\.sportsrc\.org\//);
    expect(first.matches[0]).toMatchObject({
      id: LIVE_ID,
      title: "Real Betis vs Como",
      kickoff: "2026-12-09T12:30:00.000Z",
      status: "inprogress",
      statusText: "67'",
      hasStream: true,
      isLocked: false,
      home: { name: "Real Betis", code: "BET", color: "#1E4331" },
      score: { home: 2, away: 1 },
    });
  });

  it("menandai laga di liga terkunci (has_stream tetap true dari upstream)", () => {
    const locked = toLeagueGroups(inprogress).find((g) => g.league.name === "Liga 1")!;
    expect(locked.league.isLocked).toBe(true);
    expect(locked.matches[0]).toMatchObject({
      id: LOCKED_LIVE_ID,
      isLocked: true,
      hasStream: true,
    });
  });

  it("warna kosong menjadi null", () => {
    const locked = toLeagueGroups(inprogress).find((g) => g.league.name === "Liga 1")!;
    expect(locked.matches[0]!.home.color).toBeNull();
  });

  it("skor belum ada menjadi null", () => {
    const upcoming = toLeagueGroups(notstarted).flatMap((g) => g.matches);
    expect(upcoming.every((m) => m.score.home === null && m.score.away === null)).toBe(true);
  });

  it("round angka menjadi teks dan laga diurutkan per kick-off", () => {
    const groups = toLeagueGroups({
      success: true,
      data: [
        {
          league: { name: "Serie A", country: "Italy" },
          matches: [
            {
              id: "b",
              timestamp: 2000,
              status: "notstarted",
              round: "16",
              teams: { home: { name: "A" }, away: { name: "B" } },
              score: null,
            },
            {
              id: "a",
              timestamp: 1000,
              status: "notstarted",
              round: "16",
              teams: { home: { name: "C" }, away: { name: "D" } },
              score: null,
            },
          ],
        },
      ],
    } as never);
    expect(groups[0]!.matches.map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("membuang badge dari host di luar allowlist gambar", () => {
    expect(
      toLeagueGroups(inprogress, { imageHosts: ["lain.test"] })[0]!.matches[0]!.home.badge,
    ).toBeNull();
    expect(
      toLeagueGroups(inprogress, { imageHosts: ["img.sportsrc.org"] })[0]!.matches[0]!.home.badge,
    ).not.toBeNull();
  });
});

describe("toMatchDetail()", () => {
  it("memetakan respons detail asli (bertingkat match_info/info)", () => {
    const result = toMatchDetail(detail);
    expect(result).toMatchObject({
      id: LIVE_ID,
      title: "Real Betis vs Como",
      kickoff: "2026-12-09T17:45:00.000Z",
      status: "notstarted",
      league: { name: "UEFA Champions League", round: "League Stage - 6" },
      venue: { stadium: "Estadio de la Cartuja", city: "Seville" },
      referee: "Francois Letexier",
      managers: { home: null, away: null },
      sourcesExpireAt: new Date(DETAIL_EXPIRES_AT * 1000).toISOString(),
    });
  });

  it("memetakan semua sumber dengan label dan bahasa", () => {
    const result = toMatchDetail(detail);
    expect(result.sources.map((s) => s.label)).toEqual(["Stream 1", "Stream 2", "Stream 3"]);
    expect(result.sources.map((s) => s.provider)).toEqual(["lola", "PPV", "capo"]);
    expect(result.sources[0]).toMatchObject({ hd: true, language: null });
  });

  it("menaruh sumber HD di urutan pertama", () => {
    const json = structuredClone(detailJson);
    json.data.sources[0]!.hd = false;
    const result = toMatchDetail(upstreamDetailResponseSchema.parse(json));
    expect(result.sources.map((s) => s.label)).toEqual(["Stream 2", "Stream 3", "Stream 1"]);
  });

  it("menyembunyikan sumber dari host di luar allowlist embed dan embedUrl kosong (liga terkunci)", () => {
    expect(toMatchDetail(detail, { embedHosts: ["lain.test"] }).sources).toEqual([]);
    expect(toMatchDetail(detail, { embedHosts: ["embed.test"] }).sources).toHaveLength(3);

    const locked = structuredClone(detailJson);
    locked.data.sources.forEach((s) => (s.embedUrl = ""));
    expect(toMatchDetail(upstreamDetailResponseSchema.parse(locked)).sources).toEqual([]);
  });

  it("sources kosong → array kosong; pelatih berbentuk objek dibaca namanya", () => {
    const result = toMatchDetail(upstreamDetailResponseSchema.parse(detailNoSourcesJson));
    expect(result.sources).toEqual([]);
    expect(result.sourcesExpireAt).toBeNull();
    expect(result.managers).toEqual({ home: "Manuel Pellegrini", away: "Cesc Fàbregas" });
  });

  it("tetap menerima bentuk datar seperti di dokumentasi SportSRC", () => {
    const { match_info: matchInfo, info, sources } = structuredClone(detailJson).data;
    const flat = { success: true, data: { ...matchInfo, ...info, sources } };
    expect(toMatchDetail(upstreamDetailResponseSchema.parse(flat))).toEqual(toMatchDetail(detail));
  });
});

describe("detailTtlSeconds()", () => {
  const now = Date.parse("2026-12-09T13:00:00Z");

  it("berlaku sampai 2 menit sebelum link kedaluwarsa", () => {
    const detail = makeMatchDetail({ sourcesExpireAt: "2026-12-09T13:05:00.000Z" });
    expect(detailTtlSeconds(detail, now)).toBe(180);
  });

  it("minimal 30 dtk", () => {
    const detail = makeMatchDetail({ sourcesExpireAt: "2026-12-09T13:00:30.000Z" });
    expect(detailTtlSeconds(detail, now)).toBe(30);
  });

  it("2 menit jika belum ada sumber", () => {
    const detail = makeMatchDetail({ sources: [], sourcesExpireAt: null });
    expect(detailTtlSeconds(detail, now)).toBe(120);
  });
});
