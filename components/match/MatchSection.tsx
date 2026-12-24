"use client";

import type { ReactNode } from "react";

import type { UseQueryResult } from "@tanstack/react-query";

import type { ApiResult } from "@/lib/api-client";
import { filterFavorites } from "@/lib/favorites";
import { excludeMatch, filterByLeague } from "@/lib/league-filter";
import { sortLeagueGroups, visibleLeagueGroups } from "@/lib/league-order";
import type { LeagueGroup as LeagueGroupData } from "@/lib/types";
import { useFavorites } from "@/hooks/useFavorites";
import { LeagueGroup } from "@/components/match/LeagueGroup";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";

type MatchSectionProps = {
  title: string;
  query: UseQueryResult<ApiResult<LeagueGroupData[]>>;
  now: number;
  showLocked: boolean;
  /** Isi saat tidak ada laga sama sekali. */
  emptyTitle: string;
  emptyDetail?: ReactNode;
  /** Hanya tampilkan satu kompetisi (filter Jadwal/Hasil, halaman liga). */
  leagueSlug?: string | null;
  /** Hanya laga kompetisi atau tim favorit (halaman Favorit). */
  onlyFavorites?: boolean;
  /** Laga yang tidak ditampilkan (halaman tonton: laga yang sedang dibuka). */
  excludeMatchId?: string | null;
  /** false di halaman liga: nama liga tidak perlu jadi link ke dirinya sendiri. */
  linkLeagues?: boolean;
};

/** Satu daftar laga per kompetisi dengan state wajib: memuat, kosong, error (design.md §6.7). */
export function MatchSection({
  title,
  query,
  now,
  showLocked,
  emptyTitle,
  emptyDetail,
  leagueSlug = null,
  onlyFavorites = false,
  excludeMatchId = null,
  linkLeagues = true,
}: MatchSectionProps) {
  const headingId = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const { sets } = useFavorites();
  const inLeague = excludeMatch(filterByLeague(query.data?.data ?? [], leagueSlug), excludeMatchId);
  const groups = sortLeagueGroups(onlyFavorites ? filterFavorites(inLeague, sets) : inLeague, sets);
  const visible = visibleLeagueGroups(groups, showLocked);
  const hiddenCount = groups.length - visible.length;

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={query.isPending}
      className="flex flex-col gap-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={headingId} className="text-lg font-semibold">
          {title}
        </h2>
        {query.data?.meta.stale && (
          <span className="text-xs text-muted">Data mungkin tertunda beberapa menit</span>
        )}
      </div>

      {query.isPending && <SectionSkeleton />}

      {query.isError && !query.data && (
        <ErrorState
          message={query.error.message}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      )}

      {query.data && visible.length === 0 && (
        <EmptyState title={emptyTitle}>
          {hiddenCount > 0
            ? `${hiddenCount} kompetisi disembunyikan karena tidak tersedia di paket gratis.`
            : emptyDetail}
        </EmptyState>
      )}

      {visible.map((group) => (
        <LeagueGroup key={group.league.slug} group={group} now={now} linkLeague={linkLeagues} />
      ))}
    </section>
  );
}

function SectionSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status">
      <span className="sr-only">Memuat daftar laga…</span>
      {[0, 1].map((key) => (
        <div key={key} className="rounded-card border border-line bg-surface p-3">
          <Skeleton className="mb-3 h-4 w-32" />
          <Skeleton className="mb-2 h-5 w-full" />
          <Skeleton className="h-5 w-4/5" />
        </div>
      ))}
    </div>
  );
}
