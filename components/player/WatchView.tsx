"use client";

import { useCallback, useState } from "react";
import Link from "next/link";

import { ApiError, isQuotaExhaustedIn } from "@/lib/api-client";
import {
  preferredSourceId,
  readPreferredProvider,
  savePreferredProvider,
} from "@/lib/preferred-source";
import type { LeagueGroup, MatchDetail } from "@/lib/types";
import { useMatchDetail } from "@/hooks/useMatchDetail";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { MatchInfo } from "@/components/match/MatchInfo";
import { ScoreBoard } from "@/components/match/ScoreBoard";
import { NoStream } from "@/components/player/NoStream";
import { defaultSourceId, nextSourceId, SourcePicker } from "@/components/player/SourcePicker";
import { StreamPlayer } from "@/components/player/StreamPlayer";
import { WatchSkeleton } from "@/components/player/WatchSkeleton";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { QuotaBanner } from "@/components/states/QuotaBanner";

type WatchViewProps = {
  id: string;
};

/** Skor & menit terbaru dari daftar live (sudah di-cache), bukan dari detail (task.md T2.19). */
function withLiveScore(detail: MatchDetail, liveGroups: LeagueGroup[] | undefined): MatchDetail {
  for (const group of liveGroups ?? []) {
    const live = group.matches.find((match) => match.id === detail.id);
    if (live) {
      return { ...detail, score: live.score, status: live.status, statusText: live.statusText };
    }
  }
  return detail;
}

export function WatchView({ id }: WatchViewProps) {
  const now = useNow();
  const detailQuery = useMatchDetail(id, now);
  const detail = detailQuery.data?.data;
  const hasKickedOff = detail ? Date.parse(detail.kickoff) <= now : false;
  const isOver = detail?.status === "finished";
  const live = useMatches("live", undefined, { enabled: hasKickedOff && !isOver });
  const [chosenId, setChosenId] = useState<string | null>(null);
  // Dibaca sekali: pilihan di tab lain tidak boleh mengganti stream yang sedang diputar di sini.
  // Aman saat hydrate karena sumber baru tampil setelah detail dimuat di browser.
  const [preferredProvider] = useState(readPreferredProvider);

  const { refetch } = detailQuery;
  const handleExpired = useCallback(() => void refetch(), [refetch]);

  if (detailQuery.isPending) return <WatchSkeleton />;

  if (detailQuery.isError) {
    const code = detailQuery.error instanceof ApiError ? detailQuery.error.code : null;
    if (code === "MATCH_LOCKED" || code === "MATCH_NOT_FOUND" || code === "INVALID_QUERY") {
      return (
        <EmptyState
          title={
            code === "MATCH_LOCKED"
              ? "Laga ini tidak tersedia di paket gratis"
              : "Laga tidak ditemukan"
          }
        >
          <Link href="/" className="text-accent underline underline-offset-4">
            Kembali ke daftar laga
          </Link>
        </EmptyState>
      );
    }
    return (
      <ErrorState
        message={detailQuery.error.message}
        onRetry={() => void refetch()}
        isRetrying={detailQuery.isFetching}
      />
    );
  }

  const match = withLiveScore(detailQuery.data.data, live.data?.data);
  const { sources } = match;
  const selectedId =
    chosenId && sources.some((source) => source.id === chosenId)
      ? chosenId
      : (preferredSourceId(sources, preferredProvider) ?? defaultSourceId(sources));
  const selected = sources.find((source) => source.id === selectedId);
  const nextId = selectedId ? nextSourceId(sources, selectedId) : null;

  const chooseSource = (sourceId: string) => {
    setChosenId(sourceId);
    const provider = sources.find((source) => source.id === sourceId)?.provider;
    if (provider) savePreferredProvider(provider);
  };

  return (
    <div className="flex flex-col gap-5">
      <QuotaBanner isVisible={isQuotaExhaustedIn([detailQuery, live])} />
      <ScoreBoard match={match} />

      {selected ? (
        <div className="flex flex-col gap-3">
          <StreamPlayer
            source={selected}
            expiresAt={match.sourcesExpireAt}
            onExpired={handleExpired}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-xs text-muted">
              Iklan di dalam player berasal dari penyedia stream.
            </p>
            {nextId && (
              <button
                type="button"
                onClick={() => chooseSource(nextId)}
                className="min-h-11 text-sm font-medium text-accent underline-offset-4 hover:underline"
              >
                Stream bermasalah? Coba sumber lain
              </button>
            )}
          </div>
          <SourcePicker sources={sources} selectedId={selected.id} onSelect={chooseSource} />
        </div>
      ) : (
        <NoStream match={match} now={now} isChecking={detailQuery.isFetching} />
      )}

      <MatchInfo match={match} />
    </div>
  );
}
