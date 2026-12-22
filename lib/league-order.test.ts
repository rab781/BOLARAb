import { describe, expect, it } from "vitest";

import { nextPlayableMatch, sortLeagueGroups, visibleLeagueGroups } from "@/lib/league-order";
import type { LeagueGroup } from "@/lib/types";
import { makeMatch } from "@/tests/factories/match";

function group(slug: string, name: string, overrides: Partial<LeagueGroup["league"]> = {}) {
  return {
    league: { slug, name, country: null, logo: null, flag: null, isLocked: false, ...overrides },
    matches: [makeMatch({ id: `${slug}-1` })],
  } satisfies LeagueGroup;
}

describe("sortLeagueGroups", () => {
  it("mengurutkan Liga Champions, lalu 5 liga top, lalu lainnya menurut nama", () => {
    const sorted = sortLeagueGroups([
      group("england-championship", "Championship"),
      group("italy-serie-a", "Serie A"),
      group("argentina-copa", "Copa Argentina"),
      group("world-uefa-champions-league", "UEFA Champions League"),
      group("england-premier-league", "Premier League"),
    ]);
    expect(sorted.map((g) => g.league.slug)).toEqual([
      "world-uefa-champions-league",
      "england-premier-league",
      "italy-serie-a",
      "england-championship",
      "argentina-copa",
    ]);
  });

  it("menaruh kompetisi favorit paling atas", () => {
    const sorted = sortLeagueGroups(
      [group("world-uefa-champions-league", "UCL"), group("england-championship", "Championship")],
      { leagues: new Set(["england-championship"]), teams: new Set() },
    );
    expect(sorted[0]?.league.slug).toBe("england-championship");
  });

  it("menaikkan laga tim favorit, dan kompetisinya di bawah kompetisi favorit", () => {
    const como = { ...makeMatch().home, name: "Como" };
    const sorted = sortLeagueGroups(
      [
        group("world-uefa-champions-league", "UCL"),
        {
          ...group("italy-serie-a", "Serie A"),
          matches: [makeMatch({ id: "lain" }), makeMatch({ id: "como", away: como })],
        },
        group("england-championship", "Championship"),
      ],
      { leagues: new Set(["england-championship"]), teams: new Set(["como"]) },
    );
    expect(sorted.map((g) => g.league.slug)).toEqual([
      "england-championship",
      "italy-serie-a",
      "world-uefa-champions-league",
    ]);
    expect(sorted[1]?.matches.map((match) => match.id)).toEqual(["como", "lain"]);
  });
});

describe("visibleLeagueGroups", () => {
  const groups = [group("a", "A"), group("b", "B", { isLocked: true })];

  it("menyembunyikan liga terkunci secara default", () => {
    expect(visibleLeagueGroups(groups, false).map((g) => g.league.slug)).toEqual(["a"]);
  });

  it("menampilkan semua jika diminta", () => {
    expect(visibleLeagueGroups(groups, true)).toHaveLength(2);
  });
});

describe("nextPlayableMatch", () => {
  const now = Date.parse("2026-12-09T10:00:00Z");

  it("memilih laga terdekat yang belum mulai dan tidak terkunci", () => {
    const groups: LeagueGroup[] = [
      {
        ...group("a", "A"),
        matches: [
          makeMatch({ id: "past", kickoff: "2026-12-09T09:00:00Z" }),
          makeMatch({ id: "later", kickoff: "2026-12-09T15:00:00Z" }),
          makeMatch({ id: "locked", kickoff: "2026-12-09T11:00:00Z", isLocked: true }),
          makeMatch({ id: "soon", kickoff: "2026-12-09T12:00:00Z" }),
        ],
      },
      {
        ...group("b", "B", { isLocked: true }),
        matches: [makeMatch({ id: "in-locked-league", kickoff: "2026-12-09T10:30:00Z" })],
      },
    ];
    expect(nextPlayableMatch(groups, now)?.match.id).toBe("soon");
  });

  it("null jika tidak ada", () => {
    expect(nextPlayableMatch([], now)).toBeNull();
  });
});
