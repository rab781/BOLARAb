"use client";

import { formatKickoff } from "@/lib/time";
import type { MatchDetail, Team } from "@/lib/types";
import { useFavorites } from "@/hooks/useFavorites";
import { FavoriteButton } from "@/components/match/FavoriteButton";
import { LiveBadge } from "@/components/match/LiveBadge";
import { TeamBadge } from "@/components/match/TeamBadge";

type ScoreBoardProps = {
  match: Pick<
    MatchDetail,
    "home" | "away" | "score" | "status" | "statusText" | "kickoff" | "league"
  >;
};

/** Header halaman tonton: papan skor besar, status, kompetisi & ronde (design.md §6.4). */
export function ScoreBoard({ match }: ScoreBoardProps) {
  const isLive = match.status === "inprogress";
  const isFinished = match.status === "finished";
  const hasScore = isLive || isFinished;

  return (
    <header className="flex flex-col items-center gap-3 py-2">
      <h1 className="sr-only">
        {match.home.name} melawan {match.away.name}
      </h1>
      <p className="text-center text-sm text-muted">
        {match.league.name}
        {match.league.round && <span className="ml-2">{match.league.round}</span>}
      </p>

      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-start gap-3">
        <TeamSide team={match.home} />
        <div className="flex flex-col items-center gap-1">
          {hasScore ? (
            <p
              className="font-score text-5xl leading-none font-bold tabular-nums sm:text-6xl"
              aria-label={`Skor ${match.score.home ?? 0} - ${match.score.away ?? 0}`}
            >
              {match.score.home ?? 0}
              <span className="mx-2 text-muted">–</span>
              {match.score.away ?? 0}
            </p>
          ) : (
            <time dateTime={match.kickoff} className="font-score text-4xl font-bold tabular-nums">
              {formatKickoff(match.kickoff)}
              <span className="ml-1 font-sans text-sm font-normal text-muted">WIB</span>
            </time>
          )}
          {isLive && <LiveBadge text={match.statusText} />}
          {isFinished && <span className="text-sm text-muted">Selesai</span>}
        </div>
        <TeamSide team={match.away} />
      </div>
    </header>
  );
}

function TeamSide({ team }: { team: Team }) {
  const { isFavoriteTeam, toggleTeam } = useFavorites();
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <TeamBadge team={team} size="lg" />
      <p className="w-full text-sm leading-tight font-semibold text-balance sm:text-base">
        {team.name}
      </p>
      <FavoriteButton
        name={team.name}
        isFavorite={isFavoriteTeam(team.name)}
        onToggle={() => toggleTeam(team)}
        className="-mt-2"
      />
    </div>
  );
}
