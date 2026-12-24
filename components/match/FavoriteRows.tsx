"use client";

import Link from "next/link";

import type { FavoriteLeague, FavoriteTeam } from "@/lib/favorites";
import { useFavorites } from "@/hooks/useFavorites";
import { FavoriteButton } from "@/components/match/FavoriteButton";
import { TeamBadge } from "@/components/match/TeamBadge";

const ROW_CLASS = "flex min-h-12 items-center gap-2.5 pr-1 pl-3";

export function FavoriteTeamRow({ team }: { team: FavoriteTeam }) {
  const { isFavoriteTeam, toggleTeam } = useFavorites();
  return (
    <li className={ROW_CLASS}>
      <TeamBadge team={team} />
      <span className="min-w-0 flex-1 truncate">{team.name}</span>
      <FavoriteButton
        name={team.name}
        isFavorite={isFavoriteTeam(team.name)}
        onToggle={() => toggleTeam(team)}
      />
    </li>
  );
}

export function FavoriteLeagueRow({ league }: { league: FavoriteLeague }) {
  const { isFavoriteLeague, toggleLeague } = useFavorites();
  return (
    <li className={ROW_CLASS}>
      {league.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- lihat TeamBadge
        <img src={league.logo} alt="" loading="lazy" className="size-6 shrink-0 object-contain" />
      ) : (
        <span aria-hidden="true" className="size-6 shrink-0 rounded-full border border-line" />
      )}
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <Link
          href={`/liga/${league.slug}`}
          className="flex min-h-11 min-w-0 items-center underline-offset-2 hover:underline"
        >
          <span className="truncate">{league.name}</span>
        </Link>
        {/* Negara membedakan liga bernama sama, mis. "Premier League". */}
        {league.country && <span className="shrink-0 text-xs text-muted">{league.country}</span>}
      </span>
      <FavoriteButton
        name={league.name}
        isFavorite={isFavoriteLeague(league.slug)}
        onToggle={() => toggleLeague(league)}
      />
    </li>
  );
}
