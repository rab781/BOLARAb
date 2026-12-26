"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";
import type { Team } from "@/lib/types";
import { RemoteLogo } from "@/components/ui/RemoteLogo";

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
      <RemoteLogo
        src={team.badge}
        size={size === "lg" ? 56 : 24}
        onError={() => setHasFailed(true)}
        className={SIZE_CLASS[size]}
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
