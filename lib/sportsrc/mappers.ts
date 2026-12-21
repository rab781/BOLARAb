import type {
  League,
  LeagueGroup,
  Match,
  MatchDetail,
  MatchStatus,
  QuotaInfo,
  StreamSource,
  Team,
} from "@/lib/types";

import type {
  UpstreamAccountResponse,
  UpstreamDetailResponse,
  UpstreamLeague,
  UpstreamMatch,
  UpstreamMatchesResponse,
} from "./schemas";

// Upstream → tipe domain. Data upstream diperlakukan sebagai input tak dipercaya
// (security-policies.md §4): URL wajib https (+ allowlist), warna wajib hex, teks dipotong.

export type MapperOptions = {
  /** Host yang boleh dipakai sebagai src iframe. Kosong = semua host https (pengembangan). */
  embedHosts?: string[];
  /** Host yang boleh dipakai sebagai src gambar. Kosong = semua host https. */
  imageHosts?: string[];
};

const MAX_TEXT = 120;
const KNOWN_STATUSES: readonly MatchStatus[] = [
  "notstarted",
  "inprogress",
  "suspended",
  "interrupted",
  "finished",
  "postponed",
  "canceled",
];

export function text(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > MAX_TEXT ? `${trimmed.slice(0, MAX_TEXT - 1)}…` : trimmed;
}

/** Mengembalikan URL hanya jika https dan (bila allowlist diisi) host-nya terdaftar. */
export function safeHttpsUrl(value: string | null | undefined, allowedHosts: string[] = []) {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (allowedHosts.length > 0 && !isAllowedHost(url.hostname, allowedHosts)) return null;
  return url.toString();
}

function isAllowedHost(hostname: string, allowedHosts: string[]) {
  const host = hostname.toLowerCase();
  return allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export function safeColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const color = value.startsWith("#") ? value : `#${value}`;
  return /^#[0-9A-Fa-f]{6}$/.test(color) ? color.toUpperCase() : null;
}

/** Unix detik (atau milidetik) → ISO 8601 UTC. */
export function unixToIso(value: number): string {
  const ms = value > 1e12 ? value : value * 1000;
  return new Date(ms).toISOString();
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function normalizeStatus(value: string): MatchStatus {
  const status = value.toLowerCase().replace(/[\s_-]/g, "");
  if (status === "live") return "inprogress";
  if (status === "ended") return "finished";
  if (status === "scheduled" || status === "upcoming") return "notstarted";
  if (status === "cancelled") return "canceled";
  return (KNOWN_STATUSES as readonly string[]).includes(status)
    ? (status as MatchStatus)
    : "notstarted";
}

function toTeam(team: UpstreamMatch["teams"]["home"], options: MapperOptions): Team {
  return {
    name: text(team.name) ?? "?",
    code: text(team.code)?.slice(0, 5) ?? null,
    color: safeColor(team.color),
    badge: safeHttpsUrl(team.badge, options.imageHosts),
  };
}

function toLeague(league: UpstreamLeague, options: MapperOptions): League {
  return {
    slug: slugify(`${league.country ?? ""} ${league.name}`),
    name: text(league.name) ?? "?",
    country: text(league.country),
    logo: safeHttpsUrl(league.logo, options.imageHosts),
    flag: safeHttpsUrl(league.flag, options.imageHosts),
    isLocked: league.locked === true,
  };
}

function toMatch(match: UpstreamMatch, isLocked: boolean, options: MapperOptions): Match {
  const home = toTeam(match.teams.home, options);
  const away = toTeam(match.teams.away, options);
  return {
    id: match.id,
    title: text(match.title) ?? `${home.name} vs ${away.name}`,
    kickoff: unixToIso(match.timestamp),
    status: normalizeStatus(match.status),
    statusText: text(match.status_detail),
    round: text(match.round),
    hasStream: match.has_stream === true,
    isLocked,
    home,
    away,
    score: {
      home: match.score?.current?.home ?? null,
      away: match.score?.current?.away ?? null,
    },
  };
}

export function toLeagueGroups(
  response: UpstreamMatchesResponse,
  options: MapperOptions = {},
): LeagueGroup[] {
  return response.data.map((group) => {
    const league = toLeague(group.league, options);
    return {
      league,
      matches: group.matches
        .map((match) => toMatch(match, league.isLocked, options))
        .sort((a, b) => a.kickoff.localeCompare(b.kickoff)),
    };
  });
}

export function toMatchDetail(
  response: UpstreamDetailResponse,
  options: MapperOptions = {},
): MatchDetail {
  const data = response.data;
  const {
    isLocked: _isLocked,
    hasStream: _hasStream,
    round,
    ...match
  } = toMatch(data, false, options);

  const sources: StreamSource[] = [];
  const expiries: number[] = [];
  (data.sources ?? []).forEach((source, index) => {
    const embedUrl = safeHttpsUrl(source.embedUrl, options.embedHosts);
    if (!embedUrl) return; // host tak dikenal / bukan https → disembunyikan
    const number = source.streamNo ?? index + 1;
    sources.push({
      id: `${source.id}-${number}`,
      label: `Stream ${number}`,
      provider: text(source.source),
      embedUrl,
      hd: source.hd === true,
      language: sourceLanguage(source.language),
    });
    if (source.expiresAt) expiries.push(source.expiresAt);
  });

  return {
    ...match,
    league: { ...toLeague(data.league, options), round: text(data.league.round) ?? round },
    venue: data.venue ? { stadium: text(data.venue.stadium), city: text(data.venue.city) } : null,
    referee: text(data.referee),
    managers: { home: text(data.managers?.home), away: text(data.managers?.away) },
    // HD lebih dulu, urutan asli dipertahankan di dalam kelompok
    sources: [...sources.filter((s) => s.hd), ...sources.filter((s) => !s.hd)],
    sourcesExpireAt: expiries.length > 0 ? unixToIso(Math.min(...expiries)) : null,
  };
}

export function toQuotaInfo(response: UpstreamAccountResponse): QuotaInfo {
  return {
    plan: text(response.data.plan),
    limitDaily: response.data.limit_daily,
    usageToday: response.data.usage_today,
    remaining: response.data.remaining,
    resetIn: text(response.data.reset_in),
  };
}

const DETAIL_TTL_WITHOUT_SOURCES = 120; // design.md §6.4: cek ulang tiap 2 menit menjelang kick-off
const DETAIL_TTL_MIN = 30;
// Link yang dikirim ke browser harus masih berlaku ≥ 2 menit: lebih besar dari margin 60 dtk
// di StreamPlayer, sehingga link yang baru diterima tidak langsung dianggap kedaluwarsa.
const EXPIRY_SAFETY_MARGIN = 120;

/** TTL cache detail: sampai expiresAt − 120 dtk (design.md §4.2), minimal 30 dtk. */
export function detailTtlSeconds(detail: MatchDetail, now: number = Date.now()): number {
  if (!detail.sourcesExpireAt) return DETAIL_TTL_WITHOUT_SOURCES;
  const secondsLeft = (Date.parse(detail.sourcesExpireAt) - now) / 1000 - EXPIRY_SAFETY_MARGIN;
  return Math.max(DETAIL_TTL_MIN, Math.floor(secondsLeft));
}

/** "Unknown" dari API tidak berguna bagi penonton; disembunyikan seperti bahasa kosong. */
function sourceLanguage(value: string | null | undefined): string | null {
  const language = text(value);
  return language && language.toLowerCase() !== "unknown" ? language : null;
}
