"use client";

import { cn } from "@/lib/cn";
import type { StreamSource } from "@/lib/types";

type SourcePickerProps = {
  sources: StreamSource[];
  selectedId: string;
  onSelect: (id: string) => void;
};

/** Sumber default: HD pertama, jika tidak ada pakai yang pertama (design.md §6.4). */
export function defaultSourceId(sources: StreamSource[]): string | null {
  return (sources.find((source) => source.hd) ?? sources[0])?.id ?? null;
}

/** Sumber setelah `currentId`, berputar ke awal. */
export function nextSourceId(sources: StreamSource[], currentId: string): string | null {
  if (sources.length < 2) return null;
  const index = sources.findIndex((source) => source.id === currentId);
  return sources[(index + 1) % sources.length]?.id ?? null;
}

export function SourcePicker({ sources, selectedId, onSelect }: SourcePickerProps) {
  return (
    <div role="group" aria-label="Pilih sumber stream" className="flex flex-wrap gap-2">
      {sources.map((source) => {
        const isSelected = source.id === selectedId;
        return (
          <button
            key={source.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(source.id)}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-control border px-3 text-sm font-medium transition-colors",
              isSelected
                ? "border-accent bg-accent/15 text-fg"
                : "border-line bg-surface text-muted hover:text-fg",
            )}
          >
            {source.label}
            {source.hd && (
              <span className="rounded bg-fg px-1 text-[0.625rem] leading-4 font-bold text-bg">
                HD
              </span>
            )}
            {source.language && <span className="font-normal">{source.language}</span>}
          </button>
        );
      })}
    </div>
  );
}
