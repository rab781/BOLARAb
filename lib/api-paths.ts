// Alamat /api/* yang dipakai hooks. public/early-data.js memakai alamat yang sama; bila berbeda,
// data diunduh dua kali (dijaga lib/early-data.test.ts).
import type { MatchListStatus } from "@/lib/types";

export function matchesPath(status: MatchListStatus, date?: string): string {
  const params = new URLSearchParams({ status });
  if (date) params.set("date", date);
  return `/api/matches?${params}`;
}

export function matchDetailPath(id: string): string {
  return `/api/match/${encodeURIComponent(id)}`;
}
