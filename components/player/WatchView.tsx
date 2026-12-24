"use client";

import { useCallback, useState } from "react";
import Link from "next/link";

import { ApiError, isQuotaExhaustedIn } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { livePollInterval } from "@/lib/polling";
import {
  preferredSourceId,
  readPreferredProvider,
  savePreferredProvider,
} from "@/lib/preferred-source";
import { readTheaterMode, saveTheaterMode } from "@/lib/theater-mode";
import type { LeagueGroup, MatchDetail } from "@/lib/types";
import { useMatchDetail } from "@/hooks/useMatchDetail";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { MatchInfo } from "@/components/match/MatchInfo";
import { MatchSection } from "@/components/match/MatchSection";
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

const TEXT_BUTTON_CLASS =
  "min-h-11 text-sm font-medium text-accent underline-offset-4 hover:underline";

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
  const isOver = detail?.status === "finished";
  // Untuk skor laga ini dan panel "Laga live lain". Poll melambat bila tidak ada laga live dan
  // kick-off laga ini masih jauh, agar halaman yang dibiarkan terbuka tidak memakan kuota.
  const live = useMatches("live", undefined, {
    enabled: detail !== undefined,
    refetchIntervalMs: (liveGroups) =>
      livePollInterval(liveGroups, [{ matches: detail && !isOver ? [detail] : [] }], now),
  });
  const [chosenId, setChosenId] = useState<string | null>(null);
  // Dibaca sekali: pilihan di tab lain tidak boleh mengganti stream yang sedang diputar di sini.
  // Aman saat hydrate karena sumber baru tampil setelah detail dimuat di browser.
  const [preferredProvider] = useState(readPreferredProvider);
  const [wantsTheater, setWantsTheater] = useState(readTheaterMode);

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

  const isTheater = wantsTheater && selected !== undefined;

  const toggleTheater = () => {
    setWantsTheater(!isTheater);
    saveTheaterMode(!isTheater);
    // Player pindah ke atas halaman; tanpa ini ia bisa berada di luar layar.
    if (!isTheater) window.scrollTo({ top: 0 });
  };

  const chooseSource = (sourceId: string) => {
    setChosenId(sourceId);
    const provider = sources.find((source) => source.id === sourceId)?.provider;
    if (provider) savePreferredProvider(provider);
  };

  // Kedua mode memakai elemen yang sama dan hanya beda kelas: iframe yang dipindah di DOM akan
  // memuat ulang stream.
  return (
    <div data-theater={isTheater || undefined} className="flex flex-col gap-5">
      <QuotaBanner isVisible={isQuotaExhaustedIn([detailQuery, live])} />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-8">
        <div className={cn("lg:col-start-1", isTheater ? "lg:row-start-2" : "lg:row-start-1")}>
          <ScoreBoard match={match} />
        </div>

        <div
          className={cn(
            isTheater
              ? // Selebar layar, tetapi player dan tombol di bawahnya tetap muat tanpa menggulir.
                "lg:col-span-2 lg:col-start-1 lg:row-start-1 lg:mx-auto lg:w-full lg:max-w-[calc((100dvh-9rem)*16/9)]"
              : "lg:col-start-1 lg:row-start-2",
          )}
        >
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
                <div className="flex flex-wrap items-center gap-x-6">
                  {nextId && (
                    <button
                      type="button"
                      onClick={() => chooseSource(nextId)}
                      className={TEXT_BUTTON_CLASS}
                    >
                      Stream bermasalah? Coba sumber lain
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleTheater}
                    className={cn(TEXT_BUTTON_CLASS, "hidden lg:block")}
                  >
                    {isTheater ? "Keluar dari mode teater" : "Mode teater"}
                  </button>
                </div>
              </div>
              <SourcePicker sources={sources} selectedId={selected.id} onSelect={chooseSource} />
            </div>
          ) : (
            <NoStream match={match} now={now} isChecking={detailQuery.isFetching} />
          )}
        </div>

        <div className="empty:hidden lg:col-start-1 lg:row-start-3">
          <MatchInfo match={match} />
        </div>

        <div
          className={cn(
            "lg:col-start-2",
            isTheater ? "lg:row-span-2 lg:row-start-2" : "lg:row-span-3 lg:row-start-1",
          )}
        >
          <MatchSection
            title="Laga live lain"
            query={live}
            now={now}
            showLocked={false}
            excludeMatchId={match.id}
            emptyTitle="Tidak ada laga live lain"
          />
        </div>
      </div>
    </div>
  );
}
