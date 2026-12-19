"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchApi } from "@/lib/api-client";
import type { LeagueGroup, MatchListStatus } from "@/lib/types";

/** Interval poll per status. Live 60 dtk (design.md §4.2); server tetap memakai cache bersama. */
export const POLL_INTERVAL_MS: Record<MatchListStatus, number> = {
  live: 60_000,
  upcoming: 5 * 60_000,
  finished: 10 * 60_000,
};

export function matchesQueryKey(status: MatchListStatus, date?: string) {
  return ["matches", status, date ?? "today"] as const;
}

type UseMatchesOptions = {
  enabled?: boolean;
  /** Ganti interval poll bawaan; fungsi menerima data terakhir (polling adaptif live). */
  refetchIntervalMs?: number | ((data: LeagueGroup[] | undefined) => number);
};

export function useMatches(
  status: MatchListStatus,
  date?: string,
  { enabled = true, refetchIntervalMs }: UseMatchesOptions = {},
) {
  return useQuery({
    queryKey: matchesQueryKey(status, date),
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ status });
      if (date) params.set("date", date);
      return fetchApi<LeagueGroup[]>(`/api/matches?${params}`, signal);
    },
    enabled,
    refetchInterval: (query) =>
      typeof refetchIntervalMs === "function"
        ? refetchIntervalMs(query.state.data?.data)
        : (refetchIntervalMs ?? POLL_INTERVAL_MS[status]),
    staleTime: POLL_INTERVAL_MS[status] / 2,
  });
}
