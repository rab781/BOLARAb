import type { Match, MatchDetail, StreamSource } from "@/lib/types";

export function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: "1001",
    title: "Arsenal vs Chelsea",
    kickoff: "2026-12-09T12:30:00.000Z",
    status: "inprogress",
    statusText: "67'",
    round: "Round 15",
    hasStream: true,
    isLocked: false,
    home: { name: "Arsenal", code: "ARS", color: "#EF0107", badge: null },
    away: { name: "Chelsea", code: "CHE", color: "#034694", badge: null },
    score: { home: 2, away: 1 },
    ...overrides,
  };
}

export function makeSource(overrides: Partial<StreamSource> = {}): StreamSource {
  return {
    id: "hdtv-1",
    label: "Stream 1",
    provider: "hdtv",
    embedUrl: "https://embed.test/?id=1001&source=hdtv",
    hd: true,
    language: "English",
    ...overrides,
  };
}

export function makeMatchDetail(overrides: Partial<MatchDetail> = {}): MatchDetail {
  const { isLocked: _l, hasStream: _h, round: _r, ...match } = makeMatch();
  return {
    ...match,
    league: {
      slug: "england-premier-league",
      name: "Premier League",
      country: "England",
      logo: null,
      flag: null,
      isLocked: false,
      round: "Round 15",
    },
    venue: { stadium: "Emirates Stadium", city: "London" },
    referee: "Michael Oliver",
    managers: { home: "Mikel Arteta", away: "Enzo Maresca" },
    sources: [makeSource()],
    sourcesExpireAt: "2026-12-09T13:10:00.000Z",
    ...overrides,
  };
}
