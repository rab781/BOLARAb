import * as z from "zod/mini";

import { compareNames } from "@/lib/compare-names";
import type { League, LeagueGroup, Match, Team } from "@/lib/types";

// Favorit tim & kompetisi (design.md §6.6, task.md T4.5). Tersimpan di localStorage saja.
// Nama dan logo ikut disimpan agar halaman Favorit tetap lengkap saat tidak ada laga hari ini.

export const FAVORITES_KEY = "bolarab:favorit";

const imageUrl = z.catch(z.nullable(z.url({ protocol: /^https$/ })), null);
const label = z.string().check(z.minLength(1), z.maxLength(120));

const favoritesSchema = z.object({
  leagues: z.array(
    z.object({
      slug: z.string().check(z.maxLength(80), z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)),
      name: label,
      country: z.catch(z.nullable(z.string()), null),
      logo: imageUrl,
    }),
  ),
  teams: z.array(
    z.object({ name: label, code: z.catch(z.nullable(z.string()), null), badge: imageUrl }),
  ),
});

export type Favorites = z.infer<typeof favoritesSchema>;
export type FavoriteLeague = Favorites["leagues"][number];
export type FavoriteTeam = Favorites["teams"][number];

/** Bentuk siap cari: slug liga dan teamKey tim. */
export type FavoriteSets = {
  leagues: ReadonlySet<string>;
  teams: ReadonlySet<string>;
};

export const EMPTY_FAVORITES: Favorites = { leagues: [], teams: [] };
export const NO_FAVORITE_SETS: FavoriteSets = { leagues: new Set(), teams: new Set() };

/** SportSRC tidak memberi id tim, jadi tim dikenali dari namanya. */
export function teamKey(name: string): string {
  return name.trim().toLowerCase();
}

/** null jika isinya rusak atau bukan bentuk yang dikenal. */
export function parseFavorites(raw: string): Favorites | null {
  try {
    const result = favoritesSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function toFavoriteSets(favorites: Favorites): FavoriteSets {
  return {
    leagues: new Set(favorites.leagues.map((league) => league.slug)),
    teams: new Set(favorites.teams.map((team) => teamKey(team.name))),
  };
}

export function toggleLeague(
  favorites: Favorites,
  { slug, name, country, logo }: Pick<League, "slug" | "name" | "country" | "logo">,
): Favorites {
  const others = favorites.leagues.filter((league) => league.slug !== slug);
  const isRemoving = others.length < favorites.leagues.length;
  return {
    ...favorites,
    leagues: isRemoving ? others : [...others, { slug, name, country, logo }],
  };
}

export function toggleTeam(
  favorites: Favorites,
  { name, code, badge }: Pick<Team, "name" | "code" | "badge">,
): Favorites {
  const others = favorites.teams.filter((team) => teamKey(team.name) !== teamKey(name));
  const isRemoving = others.length < favorites.teams.length;
  return { ...favorites, teams: isRemoving ? others : [...others, { name, code, badge }] };
}

export function hasFavoriteTeam(match: Match, teams: ReadonlySet<string>): boolean {
  return teams.has(teamKey(match.home.name)) || teams.has(teamKey(match.away.name));
}

/** Semua laga kompetisi favorit, ditambah laga tim favorit di kompetisi lain. */
export function filterFavorites(groups: LeagueGroup[], sets: FavoriteSets): LeagueGroup[] {
  return groups.flatMap((group) => {
    if (sets.leagues.has(group.league.slug)) return [group];
    const matches = group.matches.filter((match) => hasFavoriteTeam(match, sets.teams));
    return matches.length > 0 ? [{ ...group, matches }] : [];
  });
}

/** Huruf kecil tanpa aksen, agar "atletico" menemukan "Atlético". */
function searchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export const MIN_SEARCH_LENGTH = 2;

/** Tim dan kompetisi yang namanya memuat kata kunci, dari daftar laga yang sudah dimuat. */
export function searchFavoritable(
  lists: (LeagueGroup[] | undefined)[],
  keyword: string,
  limit = 8,
): { leagues: League[]; teams: Team[] } {
  const needle = searchText(keyword);
  if (needle.length < MIN_SEARCH_LENGTH) return { leagues: [], teams: [] };

  const leagues = new Map<string, League>();
  const teams = new Map<string, Team>();
  for (const { league, matches } of lists.flatMap((groups) => groups ?? [])) {
    if (searchText(league.name).includes(needle)) leagues.set(league.slug, league);
    for (const team of matches.flatMap((match) => [match.home, match.away])) {
      if (searchText(team.name).includes(needle)) teams.set(teamKey(team.name), team);
    }
  }
  const byName = (a: { name: string }, b: { name: string }) => compareNames(a.name, b.name);
  return {
    leagues: [...leagues.values()].sort(byName).slice(0, limit),
    teams: [...teams.values()].sort(byName).slice(0, limit),
  };
}
