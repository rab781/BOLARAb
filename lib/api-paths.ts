// Alamat /api/* yang dipakai hooks dan header preload (lib/preload-headers.ts). Harus sama persis:
// preload yang berbeda alamat berarti data diunduh dua kali.
import type { MatchListStatus } from "./types";

export function matchesPath(status: MatchListStatus, date?: string): string {
  const params = new URLSearchParams({ status });
  if (date) params.set("date", date);
  return `/api/matches?${params}`;
}

export function matchDetailPath(id: string): string {
  return `/api/match/${encodeURIComponent(id)}`;
}
