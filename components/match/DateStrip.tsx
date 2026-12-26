"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

import { cn } from "@/lib/cn";
import type { StripDay } from "@/lib/date-strip";
import { centerInScroller } from "@/lib/scroll";
import { Skeleton } from "@/components/ui/Skeleton";

type DateStripProps = {
  days: StripDay[];
  selected: string;
  /** URL untuk satu hari; hari ini tanpa ?tanggal agar URL tetap bersih. */
  hrefFor: (date: string) => string;
};

/** Pilih hari untuk Jadwal/Hasil (design.md §6.5). Tanggal disimpan di URL. */
export function DateStrip({ days, selected, hrefFor }: DateStripProps) {
  const selectedRef = useRef<HTMLAnchorElement>(null);

  // Di layar sempit strip bisa digulir: pastikan hari terpilih terlihat.
  useEffect(() => {
    centerInScroller(selectedRef.current);
  }, [selected]);

  return (
    <nav
      aria-label="Pilih tanggal"
      data-scroller
      className="relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex gap-2">
        {days.map((day) => {
          const isSelected = day.date === selected;
          return (
            <li key={day.date} className="shrink-0">
              <Link
                ref={isSelected ? selectedRef : undefined}
                href={hrefFor(day.date)}
                scroll={false}
                aria-current={isSelected ? "date" : undefined}
                className={cn(
                  "flex min-h-14 min-w-14 flex-col items-center justify-center rounded-control border px-3 py-1 transition-colors",
                  isSelected
                    ? "border-accent bg-accent/15 text-fg"
                    : "border-line bg-surface text-muted hover:text-fg",
                )}
              >
                <span className="text-xs font-medium whitespace-nowrap">{day.label}</span>{" "}
                <span className="font-score text-xl leading-6 font-bold tabular-nums">
                  {day.day}
                </span>{" "}
                {/* Nama tautan memuat teks yang terlihat, agar bisa dipilih dengan perintah suara. */}
                <span className="sr-only">{day.month}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function DateStripSkeleton({ count }: { count: number }) {
  return (
    <div className="flex gap-2 overflow-hidden" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-14 w-14 shrink-0" />
      ))}
    </div>
  );
}
