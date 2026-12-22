"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";
import type { Team } from "@/lib/types";

type TeamBadgeProps = {
  team: Pick<Team, "name" | "code" | "badge">;
  size?: "sm" | "lg";
};

const SIZE_CLASS = {
  sm: "size-6 text-[0.5rem]",
  lg: "size-14 text-sm",
} as const;

/** Logo tim; jika tidak ada atau gagal dimuat, lingkaran berisi kode tim (design.md §6.3). */
export function TeamBadge({ team, size = "sm" }: TeamBadgeProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const fallbackText = (team.code ?? team.name).slice(0, 3).toUpperCase();

  if (team.badge && !hasFailed) {
    return (
      // URL logo sudah lolos allowlist IMAGE_HOSTS di mapper. <img> biasa karena logo kecil
      // dan CDN-nya sudah mengompres; next/image hanya menambah lompatan lewat server.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={team.badge}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setHasFailed(true)}
        className={cn("shrink-0 object-contain", SIZE_CLASS[size])}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-bg font-semibold text-muted",
        SIZE_CLASS[size],
      )}
    >
      {fallbackText}
    </span>
  );
}
