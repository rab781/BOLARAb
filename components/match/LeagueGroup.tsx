"use client";

import Link from "next/link";

import { cn } from "@/lib/cn";
import type { LeagueGroup as LeagueGroupData } from "@/lib/types";
import { useFavorites } from "@/hooks/useFavorites";
import { FavoriteButton } from "@/components/match/FavoriteButton";
import { MatchCard } from "@/components/match/MatchCard";

type LeagueGroupProps = {
  group: LeagueGroupData;
  now: number;
  /** false di halaman liga itu sendiri; bintangnya juga sudah ada di judul halaman. */
  linkLeague?: boolean;
};

export function LeagueGroup({ group, now, linkLeague = true }: LeagueGroupProps) {
  const { league, matches } = group;
  const { isFavoriteLeague, isFavoriteTeam, toggleLeague } = useFavorites();
  const headingId = `league-${league.slug}`;

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "overflow-hidden rounded-card border border-line bg-surface",
        league.isLocked && "opacity-70",
      )}
    >
      <header className="flex items-center min-h-11 gap-2.5 border-b border-line px-3">
        {league.logo && (
          // eslint-disable-next-line @next/next/no-img-element -- lihat TeamBadge
          <img src={league.logo} alt="" loading="lazy" className="size-5 object-contain" />
        )}
        <h3 id={headingId} className="min-w-0 truncate text-sm font-semibold">
          {linkLeague ? (
            <Link
              href={`/liga/${league.slug}`}
              className="underline-offset-2 hover:underline focus-visible:underline"
            >
              {league.name}
            </Link>
          ) : (
            league.name
          )}
        </h3>
        {league.country && <span className="truncate text-xs text-muted">{league.country}</span>}
        {league.isLocked && (
          <span className="ml-auto shrink-0 text-xs text-muted">Tidak ada di paket gratis</span>
        )}
        {linkLeague && (
          <FavoriteButton
            name={league.name}
            isFavorite={isFavoriteLeague(league.slug)}
            onToggle={() => toggleLeague(league)}
            className={cn("-mr-2", !league.isLocked && "ml-auto")}
          />
        )}
      </header>
      <ul className="divide-y divide-line">
        {matches.map((match) => (
          <li key={match.id}>
            <MatchCard match={match} now={now} isFavoriteTeam={isFavoriteTeam} />
          </li>
        ))}
      </ul>
    </section>
  );
}
