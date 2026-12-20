"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

import { cn } from "@/lib/cn";
import type { LeagueOption } from "@/lib/league-filter";
import { centerInScroller } from "@/lib/scroll";

type LeagueFilterProps = {
  options: LeagueOption[];
  /** Slug liga terpilih; null = semua kompetisi. */
  selected: string | null;
  /** Nama liga terpilih bila tidak ada di options (tidak ada laga pada hari ini). */
  selectedName: string | null;
  hrefFor: (slug: string | null) => string;
};

/** Chip filter kompetisi di Jadwal/Hasil (design.md §6.5). Pilihan disimpan di URL. */
export function LeagueFilter({ options, selected, selectedName, hrefFor }: LeagueFilterProps) {
  const selectedRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    centerInScroller(selectedRef.current);
  }, [selected]);

  // Satu kompetisi saja tanpa filter aktif: chip tidak membantu memilih apa pun.
  if (options.length < 2 && !selected) return null;

  const missing = selected && !options.some((option) => option.slug === selected);
  const chips: (LeagueOption | null)[] = [
    null,
    ...(missing ? [{ slug: selected, name: selectedName ?? selected, logo: null, count: 0 }] : []),
    ...options,
  ];

  return (
    <nav
      aria-label="Pilih kompetisi"
      data-scroller
      className="relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex gap-2">
        {chips.map((option) => {
          const slug = option?.slug ?? null;
          const isSelected = slug === selected;
          return (
            <li key={slug ?? "semua"} className="shrink-0">
              <Link
                ref={isSelected ? selectedRef : undefined}
                href={hrefFor(slug)}
                scroll={false}
                aria-current={isSelected ? "true" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
                  isSelected
                    ? "border-accent bg-accent/15 font-medium text-fg"
                    : "border-line bg-surface text-muted hover:text-fg",
                )}
              >
                {option?.logo && (
                  // eslint-disable-next-line @next/next/no-img-element -- lihat TeamBadge
                  <img src={option.logo} alt="" loading="lazy" className="size-4 object-contain" />
                )}
                <span>{option ? option.name : "Semua"}</span>
                {option && option.count > 0 && (
                  <span className="text-xs text-muted tabular-nums">
                    <span className="sr-only">, </span>
                    {option.count}
                    <span className="sr-only"> laga</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
