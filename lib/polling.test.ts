import { describe, expect, it } from "vitest";

import { IDLE_POLL_MS, LIVE_POLL_MS, livePollInterval } from "@/lib/polling";
import type { LeagueGroup } from "@/lib/types";
import { makeMatch } from "@/tests/factories/match";

const NOW = Date.parse("2026-12-09T12:00:00Z");
const league = { slug: "a", name: "A", country: null, logo: null, flag: null, isLocked: false };
const groupWith = (kickoff: string): LeagueGroup[] => [
  { league, matches: [makeMatch({ status: "notstarted", kickoff })] },
];

describe("livePollInterval", () => {
  it("poll cepat selama data belum dimuat", () => {
    expect(livePollInterval(undefined, undefined, NOW)).toBe(LIVE_POLL_MS);
  });

  it("poll cepat jika ada laga live", () => {
    expect(livePollInterval([{ league, matches: [makeMatch()] }], [], NOW)).toBe(LIVE_POLL_MS);
  });

  it("poll cepat jika kick-off terdekat ≤ 30 menit lagi atau sudah lewat", () => {
    expect(livePollInterval([], groupWith("2026-12-09T12:25:00Z"), NOW)).toBe(LIVE_POLL_MS);
    expect(livePollInterval([], groupWith("2026-12-09T11:55:00Z"), NOW)).toBe(LIVE_POLL_MS);
  });

  it("poll lambat jika tidak ada laga live dan kick-off terdekat > 30 menit", () => {
    expect(livePollInterval([], groupWith("2026-12-09T14:00:00Z"), NOW)).toBe(IDLE_POLL_MS);
    expect(livePollInterval([], [], NOW)).toBe(IDLE_POLL_MS);
  });
});
