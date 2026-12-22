"use client";

import type { ReactNode } from "react";

import { isQuotaExhaustedIn } from "@/lib/api-client";
import { useFavorites } from "@/hooks/useFavorites";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { FavoriteLeagueRow, FavoriteTeamRow } from "@/components/match/FavoriteRows";
import { FavoriteSearch } from "@/components/match/FavoriteSearch";
import { MatchSection } from "@/components/match/MatchSection";
import { EmptyState } from "@/components/states/EmptyState";
import { QuotaBanner } from "@/components/states/QuotaBanner";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Halaman Favorit (task.md T4.5). Memakai query yang sama dengan Beranda/Hasil, jadi tidak
 * menambah request ke server.
 */
export function FavoritesView() {
  const now = useNow(30_000);
  const { favorites } = useFavorites();
  const live = useMatches("live");
  const upcoming = useMatches("upcoming");
  const finished = useMatches("finished");
  const queries = [live, upcoming, finished];

  // now = 0 saat prerender: favorit belum terbaca, jangan tampilkan "belum ada favorit" dulu.
  if (!now) return <FavoritesSkeleton />;

  const { teams, leagues } = favorites;
  const hasFavorites = teams.length > 0 || leagues.length > 0;
  // Liga terkunci tetap tampil: pengguna sendiri yang memilihnya.
  const sectionProps = { now, showLocked: true, onlyFavorites: true };

  return (
    <div className="flex flex-col gap-8">
      <QuotaBanner isVisible={isQuotaExhaustedIn(queries)} />

      {hasFavorites ? (
        <>
          <MatchSection
            title="Sedang live"
            query={live}
            emptyTitle="Tidak ada laga favorit yang sedang live"
            {...sectionProps}
          />
          <MatchSection
            title="Nanti hari ini"
            query={upcoming}
            emptyTitle="Tidak ada laga favorit lagi hari ini"
            {...sectionProps}
          />
          <MatchSection
            title="Hasil hari ini"
            query={finished}
            emptyTitle="Belum ada hasil laga favorit hari ini"
            {...sectionProps}
          />
        </>
      ) : (
        <EmptyState title="Belum ada favorit">
          Cari tim atau kompetisi di bawah, atau tekan bintang di daftar laga. Laga favorit tampil
          di sini dan naik ke atas di semua daftar.
        </EmptyState>
      )}

      <FavoriteSearch
        lists={queries.map((query) => query.data?.data)}
        isLoading={queries.some((query) => query.isPending)}
      />

      {teams.length > 0 && (
        <FavoriteList title="Tim favorit">
          {teams.map((team) => (
            <FavoriteTeamRow key={team.name} team={team} />
          ))}
        </FavoriteList>
      )}
      {leagues.length > 0 && (
        <FavoriteList title="Kompetisi favorit">
          {leagues.map((league) => (
            <FavoriteLeagueRow key={league.slug} league={league} />
          ))}
        </FavoriteList>
      )}

      {hasFavorites && (
        <p className="text-sm text-muted">
          Favorit hanya tersimpan di browser ini, tidak ikut ke perangkat lain.
        </p>
      )}
    </div>
  );
}

function FavoriteList({ title, children }: { title: string; children: ReactNode }) {
  const headingId = title.toLowerCase().replaceAll(" ", "-");
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      <ul className="divide-y divide-line rounded-card border border-line bg-surface">
        {children}
      </ul>
    </section>
  );
}

function FavoritesSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status">
      <span className="sr-only">Memuat favorit…</span>
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
