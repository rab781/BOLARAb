"use client";

import { useMemo, useSyncExternalStore } from "react";

import {
  EMPTY_FAVORITES,
  type Favorites,
  FAVORITES_KEY,
  parseFavorites,
  teamKey,
  toFavoriteSets,
  toggleLeague,
  toggleTeam,
} from "@/lib/favorites";
import type { League, Team } from "@/lib/types";

// localStorage adalah sumber kebenaran; `current` hanya hasil parse terakhir. Bila penyimpanan
// diblokir atau penuh, `current` tetap berlaku sampai halaman dimuat ulang.
let currentRaw: string | null = null;
let current: Favorites = EMPTY_FAVORITES;
const listeners = new Set<() => void>();

function getSnapshot(): Favorites {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(FAVORITES_KEY);
  } catch {
    return current;
  }
  if (raw !== currentRaw) {
    const parsed = raw === null ? EMPTY_FAVORITES : parseFavorites(raw);
    currentRaw = raw;
    current = parsed ?? EMPTY_FAVORITES;
    if (!parsed) {
      // Isi rusak: abaikan dan hapus (security-policies.md §3).
      window.localStorage.removeItem(FAVORITES_KEY);
      currentRaw = null;
    }
  }
  return current;
}

const getServerSnapshot = () => EMPTY_FAVORITES;

function notify() {
  listeners.forEach((listener) => listener());
}

/** Event "storage" hanya datang dari tab lain; key null berarti seluruh penyimpanan dihapus. */
function handleStorage(event: StorageEvent) {
  if (event.key === FAVORITES_KEY || event.key === null) notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", handleStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", handleStorage);
  };
}

function update(change: (favorites: Favorites) => Favorites) {
  const next = change(getSnapshot());
  const raw = JSON.stringify(next);
  current = next;
  try {
    window.localStorage.setItem(FAVORITES_KEY, raw);
    currentRaw = raw;
  } catch {
    // Penyimpanan diblokir atau penuh: favorit berlaku sampai halaman dimuat ulang.
  }
  notify();
}

const toggleFavoriteLeague = (league: Pick<League, "slug" | "name" | "country" | "logo">) =>
  update((favorites) => toggleLeague(favorites, league));

const toggleFavoriteTeam = (team: Pick<Team, "name" | "code" | "badge">) =>
  update((favorites) => toggleTeam(favorites, team));

/** Favorit pengguna di browser ini. Kosong saat prerender dan hydrate. */
export function useFavorites() {
  const favorites = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const sets = useMemo(() => toFavoriteSets(favorites), [favorites]);

  return {
    favorites,
    sets,
    isFavoriteLeague: (slug: string) => sets.leagues.has(slug),
    isFavoriteTeam: (name: string) => sets.teams.has(teamKey(name)),
    toggleLeague: toggleFavoriteLeague,
    toggleTeam: toggleFavoriteTeam,
  };
}
