import type { LeagueGroup } from "@/lib/types";

// design.md §6.2: kompetisi favorit → Liga Champions → 5 liga top → lainnya.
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

function rank(slug: string, favoriteSlugs: ReadonlySet<string>): number {
  if (favoriteSlugs.has(slug)) return -1;
  const index = (PRIORITY_LEAGUE_SLUGS as readonly string[]).indexOf(slug);
  return index === -1 ? PRIORITY_LEAGUE_SLUGS.length : index;
}

/** Urutan stabil: peringkat prioritas, lalu nama liga. Tidak mengubah array masukan. */
export function sortLeagueGroups(
  groups: LeagueGroup[],
  favoriteSlugs: ReadonlySet<string> = new Set(),
): LeagueGroup[] {
  return [...groups].sort(
    (a, b) =>
      rank(a.league.slug, favoriteSlugs) - rank(b.league.slug, favoriteSlugs) ||
      a.league.name.localeCompare(b.league.name),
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
