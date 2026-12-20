"use client";

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { isQuotaExhaustedIn } from "@/lib/api-client";
import { dayListCopy, type DayListKind, resolveSelectedDate, stripDays } from "@/lib/date-strip";
import { todayIn } from "@/lib/time";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { DateStrip, DateStripSkeleton } from "@/components/match/DateStrip";
import { MatchSection } from "@/components/match/MatchSection";
import { QuotaBanner } from "@/components/states/QuotaBanner";
import { Toggle } from "@/components/ui/Toggle";

/** Hari lain jarang berubah: cukup dicek ulang tiap 30 menit. */
const OTHER_DAY_POLL_MS = 30 * 60_000;

type DayListProps = {
  status: DayListKind;
};

/** Daftar satu hari WIB untuk Jadwal/Hasil, dengan strip tanggal (task.md T4.1–T4.3). */
export function DayList({ status }: DayListProps) {
  const [showLocked, setShowLocked] = useState(false);
  const now = useNow(30_000);
  const pathname = usePathname();
  const param = useSearchParams().get("tanggal");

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

  return (
    <div className="flex flex-col gap-4">
      {days && today && selected ? (
        <DateStrip days={days} selected={selected} today={today} basePath={pathname} />
      ) : (
        <DateStripSkeleton count={status === "upcoming" ? 6 : 8} />
      )}
      <QuotaBanner isVisible={isQuotaExhaustedIn([query])} />
      <MatchSection
        title={copy?.title ?? (status === "upcoming" ? "Jadwal" : "Hasil")}
        query={query}
        now={now}
        showLocked={showLocked}
        emptyTitle={copy?.emptyTitle ?? ""}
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
