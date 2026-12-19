import Link from "next/link";

import { countdown, formatKickoff } from "@/lib/time";
import type { Match, Team } from "@/lib/types";
import { LiveBadge } from "@/components/match/LiveBadge";
import { TeamBadge } from "@/components/match/TeamBadge";

type MatchCardProps = {
  match: Match;
  /** Waktu sekarang (ms) dari induk, agar semua kartu berbagi satu jam. */
  now: number;
};

const COUNTDOWN_LIMIT_MS = 60 * 60_000;

export function MatchCard({ match, now }: MatchCardProps) {
  const isLive = match.status === "inprogress";
  const isFinished = match.status === "finished";
  const isUpcoming = !isLive && !isFinished;
  const canWatch = match.hasStream && !match.isLocked && !isFinished;
  const msToKickoff = Date.parse(match.kickoff) - now;
  const kickoffCountdown =
    isUpcoming && msToKickoff < COUNTDOWN_LIMIT_MS ? countdown(match.kickoff, now) : null;
  const showScore = !isUpcoming;

  return (
    <article
      aria-label={`${match.home.name} melawan ${match.away.name}`}
      className="flex items-center gap-3 px-3 py-2.5"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <TeamRow team={match.home} score={match.score.home} showScore={showScore} />
        <TeamRow team={match.away} score={match.score.away} showScore={showScore} />
      </div>

      <div className="flex w-24 shrink-0 flex-col items-end gap-1.5 text-sm">
        {isLive && <LiveBadge text={match.statusText} />}
        {isFinished && <span className="font-medium text-muted">Selesai</span>}
        {isUpcoming && (
          <span className="flex flex-col items-end leading-tight">
            <time dateTime={match.kickoff} className="font-score text-lg tabular-nums">
              {formatKickoff(match.kickoff)}
              <span className="ml-1 font-sans text-xs text-muted">WIB</span>
            </time>
            {kickoffCountdown && (
              <span className="text-xs text-accent">mulai {kickoffCountdown} lagi</span>
            )}
          </span>
        )}

        {canWatch ? (
          <Link
            href={`/match/${match.id}`}
            aria-label={`Tonton ${match.home.name} melawan ${match.away.name}`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control bg-accent px-4 font-semibold text-bg hover:bg-accent/90"
          >
            Tonton
          </Link>
        ) : (
          match.isLocked && <span className="text-xs text-muted">Tidak tersedia</span>
        )}
      </div>
    </article>
  );
}

type TeamRowProps = {
  team: Team;
  score: number | null;
  showScore: boolean;
};

function TeamRow({ team, score, showScore }: TeamRowProps) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="h-5 w-1 shrink-0 rounded-full bg-line"
        // Warna tim dari API (sudah divalidasi hex oleh safeColor di mapper).
        style={team.color ? { backgroundColor: team.color } : undefined}
      />
      <TeamBadge team={team} />
      <span className="min-w-0 flex-1 truncate">{team.name}</span>
      {showScore && (
        <span className="font-score text-xl leading-none font-semibold tabular-nums">
          {score ?? "–"}
        </span>
      )}
    </div>
  );
}
