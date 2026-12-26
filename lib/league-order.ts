import { compareNames } from "@/lib/compare-names";
import { type FavoriteSets, hasFavoriteTeam, NO_FAVORITE_SETS } from "@/lib/favorites";
import type { LeagueGroup, Match } from "@/lib/types";

// design.md §6.2 & §6.6: kompetisi favorit → kompetisi yang memuat tim favorit → Liga Champions → 5 liga top → lainnya.
// Slug = slugify(`${country} ${name}`) dari mapper; nama saja tidak unik
// (mis. "Premier League" juga ada di negara lain).
export const PRIORITY_LEAGUE_SLUGS = [
  "world-uefa-champions-league",
  "england-premier-league",
  "spain-la-liga",
  "italy-serie-a",
  "germany-bundesliga",
  "france-ligue-1",
] as const;

function rank({ league: { slug }, matches }: LeagueGroup, favorites: FavoriteSets): number {
  if (favorites.leagues.has(slug)) return -2;
  if (matches.some((match) => hasFavoriteTeam(match, favorites.teams))) return -1;
  const index = (PRIORITY_LEAGUE_SLUGS as readonly string[]).indexOf(slug);
  return index === -1 ? PRIORITY_LEAGUE_SLUGS.length : index;
}

/**
 * Urutan stabil: peringkat prioritas, lalu nama liga. Laga tim favorit naik ke atas di dalam
 * kompetisinya. Tidak mengubah array masukan.
 */
export function sortLeagueGroups(
  groups: LeagueGroup[],
  favorites: FavoriteSets = NO_FAVORITE_SETS,
): LeagueGroup[] {
  return [...groups]
    .sort(
      (a, b) =>
        rank(a, favorites) - rank(b, favorites) || compareNames(a.league.name, b.league.name),
    )
    .map((group) => ({ ...group, matches: favoriteTeamsFirst(group.matches, favorites.teams) }));
}

function favoriteTeamsFirst(matches: Match[], teams: ReadonlySet<string>): Match[] {
  if (teams.size === 0) return matches;
  return [...matches].sort(
    (a, b) => Number(hasFavoriteTeam(b, teams)) - Number(hasFavoriteTeam(a, teams)),
  );
}

/** Liga terkunci (paket Free tidak bisa memutarnya) disembunyikan kecuali diminta. */
export function visibleLeagueGroups(groups: LeagueGroup[], showLocked: boolean): LeagueGroup[] {
  return showLocked ? groups : groups.filter((group) => !group.league.isLocked);
}

/** Laga terdekat yang belum mulai dan bisa ditonton, untuk empty state live. */
export function nextPlayableMatch(groups: LeagueGroup[], now: number = Date.now()) {
  let next: { match: LeagueGroup["matches"][number]; league: LeagueGroup["league"] } | null = null;
  for (const group of groups) {
    if (group.league.isLocked) continue;
    for (const match of group.matches) {
      if (match.isLocked || Date.parse(match.kickoff) < now) continue;
      if (!next || match.kickoff < next.match.kickoff) next = { match, league: group.league };
    }
  }
  return next;
}
