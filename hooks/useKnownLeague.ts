"use client";

import { useQueryClient } from "@tanstack/react-query";

import type { ApiResult } from "@/lib/api-client";
import { findLeague } from "@/lib/league-filter";
import type { League, LeagueGroup } from "@/lib/types";

/**
 * Data liga dari daftar laga yang sudah dimuat di sesi ini (hari/status apa pun), agar nama dan
 * logo tetap benar saat liga tidak bermain pada tanggal yang sedang dibuka.
 */
export function useKnownLeague(slug: string | null, current: (LeagueGroup[] | undefined)[] = []) {
  const queryClient = useQueryClient();
  if (!slug) return null;
  const cached = queryClient
    .getQueriesData<ApiResult<LeagueGroup[]>>({ queryKey: ["matches"] })
    .map(([, data]) => data?.data);
  return findLeague([...current, ...cached], slug) satisfies League | null;
}
