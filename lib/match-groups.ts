import type { LeagueGroup } from "@/lib/types";

/**
 * Gabungkan beberapa daftar liga (mis. dua tanggal UTC) menjadi satu:
 * liga dengan slug sama disatukan, laga ganda (id sama) dibuang, laga diurutkan per kick-off.
 */
export function mergeLeagueGroups(lists: LeagueGroup[][]): LeagueGroup[] {
  const bySlug = new Map<string, LeagueGroup>();
  const seen = new Set<string>();

  for (const groups of lists) {
    for (const group of groups) {
      const target = bySlug.get(group.league.slug) ?? { league: group.league, matches: [] };
      for (const match of group.matches) {
        if (seen.has(match.id)) continue;
        seen.add(match.id);
        target.matches.push(match);
      }
      bySlug.set(group.league.slug, target);
    }
  }

  return [...bySlug.values()]
    .map((group) => ({
      ...group,
      matches: group.matches.sort((a, b) => a.kickoff.localeCompare(b.kickoff)),
    }))
    .filter((group) => group.matches.length > 0);
}

/** Hanya laga dengan kick-off di [startIso, endIso). Liga yang jadi kosong dibuang. */
export function filterByKickoff(groups: LeagueGroup[], startIso: string, endIso: string) {
  return groups
    .map((group) => ({
      ...group,
      matches: group.matches.filter((m) => m.kickoff >= startIso && m.kickoff < endIso),
    }))
    .filter((group) => group.matches.length > 0);
}
