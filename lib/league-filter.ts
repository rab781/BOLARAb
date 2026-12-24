import type { FavoriteSets } from "@/lib/favorites";
import { sortLeagueGroups, visibleLeagueGroups } from "@/lib/league-order";
import type { League, LeagueGroup } from "@/lib/types";

// Filter kompetisi untuk Jadwal/Hasil (design.md §6.5, task.md T4.4).
// Pilihan disimpan di URL (?liga=slug) bersama ?tanggal agar bisa dibagikan dan Back berfungsi.

export const LEAGUE_PARAM = "liga";
export const DATE_PARAM = "tanggal";

/** Slug buatan mapper: huruf kecil, angka, tanda hubung. Selain itu dianggap tidak ada filter. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function resolveLeagueParam(param: string | null): string | null {
  if (!param || param.length > 80 || !SLUG_PATTERN.test(param)) return null;
  return param;
}

export type LeagueOption = {
  slug: string;
  name: string;
  logo: string | null;
  count: number;
};

/** Kompetisi yang tampil di daftar (urutan sama dengan daftar laga), untuk chip filter. */
export function leagueOptions(
  groups: LeagueGroup[],
  showLocked: boolean,
  favorites?: FavoriteSets,
): LeagueOption[] {
  return visibleLeagueGroups(sortLeagueGroups(groups, favorites), showLocked).map(
    ({ league, matches }) => ({
      slug: league.slug,
      name: league.name,
      logo: league.logo,
      count: matches.length,
    }),
  );
}

export function filterByLeague(groups: LeagueGroup[], slug: string | null): LeagueGroup[] {
  return slug ? groups.filter((group) => group.league.slug === slug) : groups;
}

/** Buang satu laga, mis. yang sedang ditonton; kompetisi yang jadi kosong ikut hilang. */
export function excludeMatch(groups: LeagueGroup[], id: string | null): LeagueGroup[] {
  if (id === null) return groups;
  return groups
    .map((group) => ({ ...group, matches: group.matches.filter((match) => match.id !== id) }))
    .filter((group) => group.matches.length > 0);
}

/** Cari data liga dari beberapa daftar (live/jadwal/hasil); null bila tidak ada di mana pun. */
export function findLeague(lists: (LeagueGroup[] | undefined)[], slug: string): League | null {
  for (const groups of lists) {
    const match = groups?.find((group) => group.league.slug === slug);
    if (match) return match.league;
  }
  return null;
}

/**
 * Nama cadangan dari slug saat liga tidak ada di data yang dimuat
 * ("england-premier-league" → "England Premier League").
 */
export function nameFromSlug(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** URL halaman daftar dengan tanggal dan liga; nilai null dihapus agar URL tetap bersih. */
export function listHref(
  basePath: string,
  params: { [DATE_PARAM]?: string | null; [LEAGUE_PARAM]?: string | null },
): string {
  const search = new URLSearchParams();
  if (params[DATE_PARAM]) search.set(DATE_PARAM, params[DATE_PARAM]);
  if (params[LEAGUE_PARAM]) search.set(LEAGUE_PARAM, params[LEAGUE_PARAM]);
  const query = search.toString();
  return query ? `${basePath}?${query}` : basePath;
}
