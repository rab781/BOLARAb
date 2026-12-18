import { describe, expect, it } from "vitest";

import { makeMatch } from "@/tests/factories/match";

import { filterByKickoff, mergeLeagueGroups } from "./match-groups";
import type { League, LeagueGroup } from "./types";

const league = (slug: string): League => ({
  slug,
  name: slug,
  country: null,
  logo: null,
  flag: null,
  isLocked: false,
});

const group = (slug: string, ...ids: [string, string][]): LeagueGroup => ({
  league: league(slug),
  matches: ids.map(([id, kickoff]) => makeMatch({ id, kickoff })),
});

describe("mergeLeagueGroups()", () => {
  it("menyatukan liga yang sama, membuang laga ganda, mengurutkan per kick-off", () => {
    const merged = mergeLeagueGroups([
      [group("ucl", ["b", "2026-12-09T20:00:00Z"]), group("epl", ["x", "2026-12-09T15:00:00Z"])],
      [group("ucl", ["a", "2026-12-09T17:45:00Z"], ["b", "2026-12-09T20:00:00Z"])],
    ]);

    expect(merged.map((g) => g.league.slug)).toEqual(["ucl", "epl"]);
    expect(merged[0]!.matches.map((m) => m.id)).toEqual(["a", "b"]);
  });
});

describe("filterByKickoff()", () => {
  it("menyimpan laga dalam rentang dan membuang liga yang jadi kosong", () => {
    const groups = [
      group("ucl", ["in", "2026-12-09T18:00:00.000Z"], ["out", "2026-12-10T18:00:00.000Z"]),
      group("epl", ["out2", "2026-12-09T16:59:59.000Z"]),
    ];

    const result = filterByKickoff(groups, "2026-12-09T17:00:00.000Z", "2026-12-10T17:00:00.000Z");

    expect(result).toHaveLength(1);
    expect(result[0]!.matches.map((m) => m.id)).toEqual(["in"]);
  });
});
