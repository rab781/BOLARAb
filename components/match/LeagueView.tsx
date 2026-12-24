"use client";

import Link from "next/link";

import { isQuotaExhaustedIn } from "@/lib/api-client";
import { LEAGUE_PARAM, listHref, nameFromSlug, resolveLeagueParam } from "@/lib/league-filter";
import { useFavorites } from "@/hooks/useFavorites";
import { useKnownLeague } from "@/hooks/useKnownLeague";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { FavoriteButton } from "@/components/match/FavoriteButton";
import { MatchSection } from "@/components/match/MatchSection";
import { EmptyState } from "@/components/states/EmptyState";
import { QuotaBanner } from "@/components/states/QuotaBanner";
import { Skeleton } from "@/components/ui/Skeleton";

type LeagueViewProps = {
  slug: string;
};

/**
 * Halaman satu kompetisi (task.md T4.4): live, sisa jadwal, dan hasil hari ini.
 * Memakai query yang sama dengan Beranda/Jadwal/Hasil, jadi tidak menambah request ke server.
 */
export function LeagueView({ slug: rawSlug }: LeagueViewProps) {
  const slug = resolveLeagueParam(decodeURIComponent(rawSlug));
  const now = useNow(30_000);
  const { isFavoriteLeague, toggleLeague } = useFavorites();
  const live = useMatches("live", undefined, { enabled: slug !== null });
  const upcoming = useMatches("upcoming", undefined, { enabled: slug !== null });
  const finished = useMatches("finished", undefined, { enabled: slug !== null });
  const league = useKnownLeague(slug, [live.data?.data, upcoming.data?.data, finished.data?.data]);

  if (!slug) {
    return (
      <EmptyState title="Kompetisi tidak ditemukan">
        <Link href="/jadwal" className="text-fg underline">
          Lihat jadwal semua kompetisi
        </Link>
      </EmptyState>
    );
  }

  const name = league?.name ?? nameFromSlug(slug);
  const filtered = { [LEAGUE_PARAM]: slug };
  // Liga terkunci tetap ditampilkan di halamannya sendiri, dengan keterangan.
  const showLocked = true;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-center gap-3">
        {league?.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- lihat TeamBadge
          <img src={league.logo} alt="" className="size-10 object-contain" />
        ) : (
          <span aria-hidden="true" className="size-10 rounded-full bg-surface" />
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{name}</h1>
          {league?.country && <p className="text-sm text-muted">{league.country}</p>}
        </div>
        <FavoriteButton
          name={name}
          isFavorite={isFavoriteLeague(slug)}
          onToggle={() =>
            toggleLeague({
              slug,
              name,
              country: league?.country ?? null,
              logo: league?.logo ?? null,
            })
          }
          className="-mr-2 ml-auto"
        />
      </header>

      {league?.isLocked && (
        <p className="rounded-card border border-line bg-surface px-4 py-3 text-sm text-muted">
          Kompetisi ini tidak tersedia di paket gratis: jadwal dan skor tampil, tetapi laganya tidak
          bisa ditonton.
        </p>
      )}

      <QuotaBanner isVisible={isQuotaExhaustedIn([live, upcoming, finished])} />

      <MatchSection
        title="Sedang live"
        query={live}
        now={now}
        showLocked={showLocked}
        leagueSlug={slug}
        linkLeagues={false}
        emptyTitle={`Tidak ada laga ${name} yang sedang live`}
      />
      <MatchSection
        title="Nanti hari ini"
        query={upcoming}
        now={now}
        showLocked={showLocked}
        leagueSlug={slug}
        linkLeagues={false}
        emptyTitle={`Tidak ada laga ${name} lagi hari ini`}
        emptyDetail={
          <Link href={listHref("/jadwal", filtered)} className="text-fg underline">
            Lihat jadwal hari lain
          </Link>
        }
      />
      <MatchSection
        title="Hasil hari ini"
        query={finished}
        now={now}
        showLocked={showLocked}
        leagueSlug={slug}
        linkLeagues={false}
        emptyTitle={`Belum ada hasil ${name} hari ini`}
        emptyDetail={
          <Link href={listHref("/hasil", filtered)} className="text-fg underline">
            Lihat hasil hari sebelumnya
          </Link>
        }
      />

      <nav aria-label={`Laga ${name} lainnya`} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Link href={listHref("/jadwal", filtered)} className="text-muted underline hover:text-fg">
          Jadwal {name} hari lain
        </Link>
        <Link href={listHref("/hasil", filtered)} className="text-muted underline hover:text-fg">
          Hasil {name} sebelumnya
        </Link>
      </nav>
    </div>
  );
}

export function LeagueViewSkeleton() {
  return (
    <div className="flex flex-col gap-8" role="status">
      <span className="sr-only">Memuat kompetisi…</span>
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <Skeleton className="h-7 w-48" />
      </div>
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
