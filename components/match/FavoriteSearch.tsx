"use client";

import { useId, useState } from "react";

import { MIN_SEARCH_LENGTH, searchFavoritable } from "@/lib/favorites";
import type { LeagueGroup } from "@/lib/types";
import { FavoriteLeagueRow, FavoriteTeamRow } from "@/components/match/FavoriteRows";

type FavoriteSearchProps = {
  lists: (LeagueGroup[] | undefined)[];
  isLoading: boolean;
};

/** Cari tim/kompetisi untuk difavoritkan. SportSRC tidak punya daftar tim, jadi sumbernya laga. */
export function FavoriteSearch({ lists, isLoading }: FavoriteSearchProps) {
  const [keyword, setKeyword] = useState("");
  const inputId = useId();
  const hintId = useId();
  const { leagues, teams } = searchFavoritable(lists, keyword);
  const hasKeyword = keyword.trim().length >= MIN_SEARCH_LENGTH;
  const isEmpty = leagues.length === 0 && teams.length === 0;

  return (
    <section className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-lg font-semibold">
        Tambah favorit
      </label>
      <input
        id={inputId}
        type="search"
        autoComplete="off"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder="Cari tim atau kompetisi"
        aria-describedby={hintId}
        className="min-h-11 w-full rounded-control border border-line bg-surface px-3 text-base placeholder:text-muted"
      />
      <p id={hintId} className="text-sm text-muted">
        Yang bisa dicari hanya tim dan kompetisi yang bermain hari ini.
      </p>
      {hasKeyword && (
        <div aria-live="polite">
          {isEmpty ? (
            <p className="py-2 text-sm">
              {isLoading ? "Memuat daftar laga…" : `Tidak ada hasil untuk “${keyword.trim()}”.`}
            </p>
          ) : (
            <ul
              aria-label="Hasil pencarian"
              className="divide-y divide-line rounded-card border border-line bg-surface"
            >
              {teams.map((team) => (
                <FavoriteTeamRow key={`tim-${team.name}`} team={team} />
              ))}
              {leagues.map((league) => (
                <FavoriteLeagueRow key={`liga-${league.slug}`} league={league} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
