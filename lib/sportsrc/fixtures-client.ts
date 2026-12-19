import account from "@/fixtures/account.json";
import detail from "@/fixtures/detail.json";
import detailNoSources from "@/fixtures/detail-no-sources.json";
import matchesFinished from "@/fixtures/matches-finished.json";
import matchesInprogress from "@/fixtures/matches-inprogress.json";
import matchesNotstarted from "@/fixtures/matches-notstarted.json";

import { NotFoundError, PremiumOnlyError, UpstreamError } from "./errors";

// Sumber data untuk SPORTSRC_MODE=fixtures (lokal, CI, preview): nol panggilan ke SportSRC.
// Mengembalikan JSON mentah berbentuk respons upstream asli, sehingga melewati schema & mapper
// yang sama dengan mode live. Lihat fixtures/README.md.

/** Semua laga di fixture berada di tanggal ini (UTC); digeser ke hari ini agar terasa nyata. */
const FIXTURE_DAY_START_MS = Date.UTC(2026, 11, 9);
const LINK_VALIDITY_SECONDS = 5 * 60;

const matchesByStatus: Record<string, unknown> = {
  inprogress: matchesInprogress,
  notstarted: matchesNotstarted,
  finished: matchesFinished,
};

type RawMatch = { id: string; timestamp: number; status: string; [key: string]: unknown };
type RawGroup = { league: Record<string, unknown>; matches: RawMatch[] };
type RawDetail = {
  success: boolean;
  data: {
    match_info: Record<string, unknown>;
    sources: Array<Record<string, unknown>>;
    info: unknown;
  };
};

function dayShiftMs(now: number) {
  return Math.floor(now / 86_400_000) * 86_400_000 - FIXTURE_DAY_START_MS;
}

/** Timestamp asli dalam milidetik; tetap mendukung detik jika fixture lama dipakai. */
function shiftTimestamp(timestamp: number, shiftMs: number) {
  return timestamp > 1e12 ? timestamp + shiftMs : timestamp + shiftMs / 1000;
}

function shiftMatches(json: unknown, shiftMs: number) {
  const copy = structuredClone(json) as { data: RawGroup[] };
  for (const group of copy.data) {
    for (const match of group.matches) match.timestamp = shiftTimestamp(match.timestamp, shiftMs);
  }
  return copy;
}

function findMatch(id: string): { group: RawGroup; match: RawMatch } | undefined {
  for (const json of Object.values(matchesByStatus)) {
    for (const group of (json as { data: RawGroup[] }).data) {
      const match = group.matches.find((m) => m.id === id);
      if (match) return { group, match };
    }
  }
  return undefined;
}

export function readFixture(params: Record<string, string>, now: number = Date.now()): unknown {
  const shiftMs = dayShiftMs(now);

  switch (params.type) {
    case "account":
      return structuredClone(account);

    case "matches": {
      const json = matchesByStatus[params.status ?? ""];
      if (!json) throw new UpstreamError(`Fixture untuk status "${params.status}" tidak ada`);
      return shiftMatches(json, shiftMs);
    }

    case "detail": {
      const found = findMatch(params.id ?? "");
      if (!found) throw new NotFoundError("Laga tidak ditemukan di fixtures");
      // Seperti API asli: detail laga di liga terkunci ditolak (403 → PremiumOnlyError).
      if ((found.group.league as { locked?: boolean }).locked === true) {
        throw new PremiumOnlyError("Liga terkunci di paket Free");
      }

      // Aturan fixture: laga yang belum mulai belum punya sumber stream.
      const hasSources = found.match.status !== "notstarted";
      const template = structuredClone(hasSources ? detail : detailNoSources) as RawDetail;
      const expiresAt = Math.floor(now / 1000) + LINK_VALIDITY_SECONDS;
      const { league: templateLeague, ...templateInfo } = template.data.match_info;

      template.data.match_info = {
        ...templateInfo,
        ...structuredClone(found.match),
        timestamp: shiftTimestamp(found.match.timestamp, shiftMs),
        league: { ...(templateLeague as object), ...structuredClone(found.group.league) },
      };
      template.data.sources = template.data.sources.map((source) => ({
        ...source,
        embedUrl: `https://embed.test/?id=${found.match.id}&source=${String(source.source)}`,
        expiresAt,
      }));
      return template;
    }

    default:
      throw new UpstreamError(`Fixture untuk type "${params.type}" tidak ada`);
  }
}
