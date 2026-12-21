// Tipe domain internal. Komponen dan klien hanya mengenal tipe di file ini,
// bukan bentuk respons SportSRC (lihat code-conventions.md §4, api-standards.md §3).

export type MatchStatus =
  "notstarted" | "inprogress" | "suspended" | "interrupted" | "finished" | "postponed" | "canceled";

/** Nilai `status` yang diterima /api/matches. */
export type MatchListStatus = "live" | "upcoming" | "finished";

export type Team = {
  name: string;
  code: string | null;
  color: string | null;
  badge: string | null;
};

export type Score = {
  home: number | null;
  away: number | null;
};

export type League = {
  slug: string;
  name: string;
  country: string | null;
  logo: string | null;
  flag: string | null;
  isLocked: boolean;
};

export type Match = {
  id: string;
  title: string;
  /** ISO 8601 UTC */
  kickoff: string;
  status: MatchStatus;
  statusText: string | null;
  round: string | null;
  hasStream: boolean;
  isLocked: boolean;
  home: Team;
  away: Team;
  score: Score;
};

export type LeagueGroup = {
  league: League;
  matches: Match[];
};

export type StreamSource = {
  id: string;
  label: string;
  /** Nama penyedia dari SportSRC; tetap sama antar laga, tidak seperti nomor di label. */
  provider: string | null;
  embedUrl: string;
  hd: boolean;
  language: string | null;
};

export type MatchDetail = Omit<Match, "isLocked" | "hasStream" | "round"> & {
  league: League & { round: string | null };
  venue: { stadium: string | null; city: string | null } | null;
  referee: string | null;
  managers: { home: string | null; away: string | null };
  sources: StreamSource[];
  /** ISO 8601 UTC; batas membuka embedUrl. null jika belum ada sumber. */
  sourcesExpireAt: string | null;
};

export type QuotaInfo = {
  plan: string | null;
  limitDaily: number | null;
  usageToday: number | null;
  remaining: number | null;
  resetIn: string | null;
};
