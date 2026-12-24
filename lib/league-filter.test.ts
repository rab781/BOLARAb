import { describe, expect, it } from "vitest";

import {
  excludeMatch,
  filterByLeague,
  findLeague,
  leagueOptions,
  listHref,
  nameFromSlug,
  resolveLeagueParam,
} from "@/lib/league-filter";
import type { League, LeagueGroup } from "@/lib/types";
import { makeMatch } from "@/tests/factories/match";

function league(slug: string, name: string, isLocked = false): League {
  return { slug, name, country: null, logo: null, flag: null, isLocked };
}

const groups: LeagueGroup[] = [
  { league: league("italy-serie-a", "Serie A"), matches: [makeMatch(), makeMatch()] },
  { league: league("indonesia-liga-1", "Liga 1", true), matches: [makeMatch()] },
  {
    league: league("world-uefa-champions-league", "UEFA Champions League"),
    matches: [makeMatch()],
  },
];

describe("resolveLeagueParam", () => {
  it("menerima slug yang sah", () => {
    expect(resolveLeagueParam("spain-la-liga")).toBe("spain-la-liga");
  });

  it.each([null, "", "Spain", "la liga", "-a", "a--b", "x".repeat(81), "<script>"])(
    "menolak %s",
    (param) => {
      expect(resolveLeagueParam(param)).toBeNull();
    },
  );
});

describe("excludeMatch", () => {
  const lists: LeagueGroup[] = [
    {
      league: league("italy-serie-a", "Serie A"),
      matches: [makeMatch({ id: "1" }), makeMatch({ id: "2" })],
    },
    { league: league("spain-la-liga", "La Liga"), matches: [makeMatch({ id: "3" })] },
  ];
  const ids = (result: LeagueGroup[]) => result.map((g) => g.matches.map((match) => match.id));

  it("membuang satu laga; kompetisi yang jadi kosong ikut hilang", () => {
    expect(ids(excludeMatch(lists, "1"))).toEqual([["2"], ["3"]]);
    expect(ids(excludeMatch(lists, "3"))).toEqual([["1", "2"]]);
    expect(excludeMatch(lists, null)).toBe(lists);
  });
});

describe("leagueOptions", () => {
  it("mengikuti urutan prioritas dan menyembunyikan liga terkunci", () => {
    expect(leagueOptions(groups, false)).toEqual([
      { slug: "world-uefa-champions-league", name: "UEFA Champions League", logo: null, count: 1 },
      { slug: "italy-serie-a", name: "Serie A", logo: null, count: 2 },
    ]);
  });

  it("menyertakan liga terkunci bila diminta", () => {
    expect(leagueOptions(groups, true).map((option) => option.slug)).toContain("indonesia-liga-1");
  });
});

describe("filterByLeague", () => {
  it("tanpa slug mengembalikan semua", () => {
    expect(filterByLeague(groups, null)).toBe(groups);
  });

  it("hanya menyisakan liga terpilih", () => {
    expect(filterByLeague(groups, "italy-serie-a").map((g) => g.league.name)).toEqual(["Serie A"]);
  });
});

describe("findLeague", () => {
  it("mencari di daftar pertama yang memuatnya", () => {
    expect(findLeague([undefined, [], groups], "italy-serie-a")?.name).toBe("Serie A");
    expect(findLeague([groups], "spain-la-liga")).toBeNull();
  });
});

describe("nameFromSlug", () => {
  it("membuat nama terbaca dari slug", () => {
    expect(nameFromSlug("england-premier-league")).toBe("England Premier League");
  });
});

describe("listHref", () => {
  it("membuang parameter kosong", () => {
    expect(listHref("/jadwal", {})).toBe("/jadwal");
    expect(listHref("/jadwal", { tanggal: null, liga: "spain-la-liga" })).toBe(
      "/jadwal?liga=spain-la-liga",
    );
    expect(listHref("/hasil", { tanggal: "2026-12-19", liga: "italy-serie-a" })).toBe(
      "/hasil?tanggal=2026-12-19&liga=italy-serie-a",
    );
  });
});
