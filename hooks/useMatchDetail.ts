"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchApi } from "@/lib/api-client";
import { matchDetailPath } from "@/lib/api-paths";
import type { MatchDetail } from "@/lib/types";

/** Mulai menunggu stream 15 menit sebelum kick-off, cek tiap 2 menit (design.md §6.4). */
export const WAIT_WINDOW_MS = 15 * 60_000;
export const WAIT_POLL_MS = 2 * 60_000;

/** Interval refetch detail: hanya saat sumber belum ada dan kick-off sudah dekat. */
export function detailRefetchInterval(detail: MatchDetail | undefined, now: number) {
  if (!detail || detail.sources.length > 0 || detail.status === "finished") return false;
  return Date.parse(detail.kickoff) - now <= WAIT_WINDOW_MS ? WAIT_POLL_MS : false;
}

export function useMatchDetail(id: string, now: number) {
  return useQuery({
    queryKey: ["match", id] as const,
    queryFn: ({ signal }) => fetchApi<MatchDetail>(matchDetailPath(id), signal),
    // Link stream hanya boleh dibuka ±5 menit; kesegaran diatur lewat sourcesExpireAt, bukan staleTime.
    staleTime: Infinity,
    gcTime: 5 * 60_000,
    refetchInterval: (query) => detailRefetchInterval(query.state.data?.data, now),
  });
}
