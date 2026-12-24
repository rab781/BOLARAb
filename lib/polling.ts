import type { LeagueGroup, Match } from "@/lib/types";

// Polling adaptif daftar live (task.md T3.9). Saat tidak ada laga berjalan dan kick-off terdekat
// masih > 30 menit lagi, poll 60 dtk hanya membuang request; turunkan ke 15 menit sebagai jaring
// pengaman (mis. jadwal berubah) daripada berhenti total.

export const LIVE_POLL_MS = 60_000;
export const IDLE_POLL_MS = 15 * 60_000;
export const WAKE_WINDOW_MS = 30 * 60_000;

type KickoffGroup = { matches: Pick<Match, "kickoff">[] };

function earliestKickoff(groups: KickoffGroup[]): number | null {
  let earliest: number | null = null;
  for (const group of groups) {
    for (const match of group.matches) {
      const kickoff = Date.parse(match.kickoff);
      if (earliest === null || kickoff < earliest) earliest = kickoff;
    }
  }
  return earliest;
}

export function livePollInterval(
  live: LeagueGroup[] | undefined,
  upcoming: KickoffGroup[] | undefined,
  now: number,
): number {
  // Data belum ada → anggap mungkin ada laga live.
  if (!live || !upcoming) return LIVE_POLL_MS;
  if (live.some((group) => group.matches.length > 0)) return LIVE_POLL_MS;
  const next = earliestKickoff(upcoming);
  // Kick-off yang sudah lewat tapi statusnya belum berubah juga dianggap "dekat".
  if (next !== null && next - now <= WAKE_WINDOW_MS) return LIVE_POLL_MS;
  return IDLE_POLL_MS;
}
