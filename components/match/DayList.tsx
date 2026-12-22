"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { isQuotaExhaustedIn } from "@/lib/api-client";
import { dayListCopy, type DayListKind, resolveSelectedDate, stripDays } from "@/lib/date-strip";
import {
  DATE_PARAM,
  LEAGUE_PARAM,
  leagueOptions,
  listHref,
  nameFromSlug,
  resolveLeagueParam,
} from "@/lib/league-filter";
import { todayIn } from "@/lib/time";
import { useFavorites } from "@/hooks/useFavorites";
import { useKnownLeague } from "@/hooks/useKnownLeague";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { DateStrip, DateStripSkeleton } from "@/components/match/DateStrip";
import { LeagueFilter } from "@/components/match/LeagueFilter";
import { MatchSection } from "@/components/match/MatchSection";
import { QuotaBanner } from "@/components/states/QuotaBanner";
import { Toggle } from "@/components/ui/Toggle";

/** Hari lain jarang berubah: cukup dicek ulang tiap 30 menit. */
const OTHER_DAY_POLL_MS = 30 * 60_000;

type DayListProps = {
  status: DayListKind;
};

/** Daftar satu hari WIB untuk Jadwal/Hasil, dengan strip tanggal dan filter kompetisi (T4.1–T4.4). */
export function DayList({ status }: DayListProps) {
  const [showLocked, setShowLocked] = useState(false);
  const now = useNow(30_000);
  const { sets: favoriteSets } = useFavorites();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const param = searchParams.get(DATE_PARAM);
  const leagueSlug = resolveLeagueParam(searchParams.get(LEAGUE_PARAM));

  // Saat prerender jam belum diketahui (now = 0): tampilkan kerangka, lalu hari ini di browser.
  const today = now ? todayIn(undefined, new Date(now)) : null;
  const selected = today ? resolveSelectedDate(status, param, today) : null;
  const isToday = selected === today;

  const query = useMatches(status, isToday ? undefined : (selected ?? undefined), {
    enabled: selected !== null,
    refetchIntervalMs: isToday ? undefined : OTHER_DAY_POLL_MS,
  });

  const copy = today && selected ? dayListCopy(status, selected, today) : null;
  const days = today ? stripDays(status, today) : null;

  // Ganti tanggal mempertahankan filter; ganti filter mempertahankan tanggal.
  const dateParam = isToday ? null : selected;
  const dateHref = (date: string) =>
    listHref(pathname, { [DATE_PARAM]: date === today ? null : date, [LEAGUE_PARAM]: leagueSlug });
  const leagueHref = (slug: string | null) =>
    listHref(pathname, { [DATE_PARAM]: dateParam, [LEAGUE_PARAM]: slug });

  const groups = query.data?.data;
  const options = groups ? leagueOptions(groups, showLocked, favoriteSets) : [];
  const knownLeague = useKnownLeague(leagueSlug, [groups]);
  const leagueName = leagueSlug ? (knownLeague?.name ?? nameFromSlug(leagueSlug)) : null;

  return (
    <div className="flex flex-col gap-4">
      {days && today && selected ? (
        <DateStrip days={days} selected={selected} hrefFor={dateHref} />
      ) : (
        <DateStripSkeleton count={status === "upcoming" ? 6 : 8} />
      )}
      {query.data && (
        <LeagueFilter
          options={options}
          selected={leagueSlug}
          selectedName={leagueName}
          hrefFor={leagueHref}
        />
      )}
      <QuotaBanner isVisible={isQuotaExhaustedIn([query])} />
      <MatchSection
        title={copy?.title ?? (status === "upcoming" ? "Jadwal" : "Hasil")}
        query={query}
        now={now}
        showLocked={showLocked}
        emptyTitle={copy?.emptyTitle ?? ""}
        leagueSlug={leagueSlug}
        emptyDetail={
          leagueName && (
            <>
              Filter aktif: {leagueName}.{" "}
              <Link href={leagueHref(null)} scroll={false} className="text-fg underline">
                Lihat semua kompetisi
              </Link>
            </>
          )
        }
      />
      <div className="border-t border-line pt-1">
        <Toggle
          label="Tampilkan laga yang tidak tersedia di paket gratis"
          checked={showLocked}
          onChange={setShowLocked}
        />
      </div>
    </div>
  );
}
