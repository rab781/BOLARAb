import { describe, expect, it } from "vitest";

import {
  EMPTY_FAVORITES,
  filterFavorites,
  parseFavorites,
  searchFavoritable,
  toFavoriteSets,
  toggleLeague,
  toggleTeam,
} from "@/lib/favorites";
import type { LeagueGroup } from "@/lib/types";
import { makeMatch } from "@/tests/factories/match";

const team = (name: string) => ({ ...makeMatch().home, name });
const league = (slug: string, name: string) => ({
  slug,
  name,
  country: null,
  logo: null,
  flag: null,
  isLocked: false,
});

const groups: LeagueGroup[] = [
  {
    league: league("spain-la-liga", "La Liga"),
    matches: [
      makeMatch({ id: "1", home: team("Atlético Madrid"), away: team("Real Betis") }),
      makeMatch({ id: "2", home: team("Sevilla"), away: team("Getafe") }),
    ],
  },
  { league: league("italy-serie-a", "Serie A"), matches: [makeMatch({ id: "3" })] },
];

describe("toggleTeam & toggleLeague", () => {
  it("menambah lalu menghapus; nama tim tidak peka huruf besar", () => {
    const added = toggleTeam(EMPTY_FAVORITES, team("Real Betis"));
    expect(added.teams).toEqual([{ name: "Real Betis", code: "ARS", badge: null }]);
    expect(toggleTeam(added, team("real betis ")).teams).toEqual([]);

    const withLeague = toggleLeague(added, league("italy-serie-a", "Serie A"));
    expect(withLeague.leagues).toEqual([
      { slug: "italy-serie-a", name: "Serie A", country: null, logo: null },
    ]);
    expect(withLeague.teams).toHaveLength(1);
    expect(toggleLeague(withLeague, league("italy-serie-a", "Serie A")).leagues).toEqual([]);
  });
});

describe("parseFavorites", () => {
  it("menolak isi rusak dan slug tidak sah", () => {
    expect(parseFavorites("bukan json")).toBeNull();
    expect(parseFavorites('{"leagues":[]}')).toBeNull();
    expect(
      parseFavorites('{"leagues":[{"slug":"../admin","name":"x","logo":null}],"teams":[]}'),
    ).toBeNull();
  });

  it("logo selain https dibuang, favoritnya tetap", () => {
    const raw =
      '{"leagues":[],"teams":[{"name":"Como","code":null,"badge":"javascript:alert(1)"}]}';
    expect(parseFavorites(raw)?.teams).toEqual([{ name: "Como", code: null, badge: null }]);
  });
});

describe("filterFavorites", () => {
  it("semua laga kompetisi favorit dan hanya laga tim favorit di kompetisi lain", () => {
    const favorites = toggleLeague(
      toggleTeam(EMPTY_FAVORITES, team("Real Betis")),
      league("italy-serie-a", "Serie A"),
    );
    const result = filterFavorites(groups, toFavoriteSets(favorites));
    expect(result.map((group) => group.matches.map((match) => match.id))).toEqual([["1"], ["3"]]);
  });

  it("tanpa favorit: kosong", () => {
    expect(filterFavorites(groups, toFavoriteSets(EMPTY_FAVORITES))).toEqual([]);
  });
});

describe("searchFavoritable", () => {
  it("mengabaikan aksen dan huruf besar, tanpa hasil ganda", () => {
    const result = searchFavoritable([groups, undefined, groups], "ATLETICO");
    expect(result.teams.map((found) => found.name)).toEqual(["Atlético Madrid"]);
    expect(searchFavoritable([groups], "serie").leagues.map((l) => l.slug)).toEqual([
      "italy-serie-a",
    ]);
  });

  it("kata kunci satu huruf belum mencari", () => {
    expect(searchFavoritable([groups], " a ")).toEqual({ leagues: [], teams: [] });
  });
});
