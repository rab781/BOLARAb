import { z } from "zod";

import { cached, type CachedResult } from "@/lib/cache";
import { getEnv } from "@/lib/env";
import { errorToResponse, fail, ok } from "@/lib/http/respond";
import { filterByKickoff, mergeLeagueGroups } from "@/lib/match-groups";
import { canCallUpstream, ttlMultiplier } from "@/lib/quota";
import { prepareRequest } from "@/lib/server-init";
import { getMatches, type UpstreamMatchStatus } from "@/lib/sportsrc/client";
import { toLeagueGroups } from "@/lib/sportsrc/mappers";
import { todayIn } from "@/lib/time";
import { isDateInRange, localDayInUtc } from "@/lib/time-range";
import type { LeagueGroup, MatchListStatus } from "@/lib/types";

// GET /api/matches?status=live|upcoming|finished&date=YYYY-MM-DD (api-standards.md §2)
//
// - live: tanpa tanggal — laga yang mulai sebelum 00:00 UTC tetap live sesudahnya.
// - upcoming/finished: `date` = hari WIB. SportSRC memakai tanggal UTC, jadi satu hari WIB
//   diambil dari dua tanggal UTC lalu disaring per jam kick-off. Cache disimpan per tanggal
//   UTC sehingga dipakai bersama oleh dua hari WIB yang bersebelahan.

const querySchema = z.object({
  status: z.enum(["live", "upcoming", "finished"]),
  date: z.string().optional(),
});

const UPSTREAM_STATUS: Record<MatchListStatus, UpstreamMatchStatus> = {
  live: "inprogress",
  upcoming: "notstarted",
  finished: "finished",
};

/** design.md §4.2 */
const BASE_TTL_SECONDS: Record<MatchListStatus, number> = {
  live: 5 * 60,
  upcoming: 30 * 60,
  finished: 60 * 60,
};

export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) {
    return fail("INVALID_QUERY", "status harus live, upcoming, atau finished", 400, {
      details: { field: "status" },
    });
  }

  const { status } = parsed.data;
  const date = parsed.data.date ?? todayIn();
  if (!isDateInRange(date)) {
    return fail("INVALID_QUERY", "date harus YYYY-MM-DD dalam rentang ±7 hari", 400, {
      details: { field: "date" },
    });
  }

  try {
    const rejection = await prepareRequest(request);
    if (rejection) return rejection;
    const env = getEnv();
    const ttl = BASE_TTL_SECONDS[status] * ttlMultiplier();
    const allowFetch = canCallUpstream(status === "live" ? "live" : "other");

    const load = (utcDate?: string) =>
      cached(
        `matches:${status}:${utcDate ?? "now"}`,
        ttl,
        async () =>
          toLeagueGroups(await getMatches({ status: UPSTREAM_STATUS[status], date: utcDate }), {
            imageHosts: env.IMAGE_HOSTS,
          }),
        { allowFetch },
      );

    let groups: LeagueGroup[];
    let results: CachedResult<LeagueGroup[]>[];

    if (status === "live") {
      const result = await load();
      results = [result];
      groups = result.value;
    } else {
      const day = localDayInUtc(date);
      results = await Promise.all(day.utcDates.map((utcDate) => load(utcDate)));
      groups = filterByKickoff(
        mergeLeagueGroups(results.map((r) => r.value)),
        day.startIso,
        day.endIso,
      );
    }

    const meta = {
      stale: results.some((r) => r.stale),
      cachedAt: results.map((r) => r.cachedAt).sort()[0]!,
    };
    // CDN hanya boleh menyimpan selama data masih segar; data basi tidak di-cache CDN sama sekali,
    // agar pembaruan cache server (setelah respons, lewat after()) langsung terlihat.
    const freshForSeconds = meta.stale
      ? 0
      : (Math.min(...results.map((r) => r.freshUntil)) - Date.now()) / 1000;
    return ok(groups, meta, { ttlSeconds: freshForSeconds });
  } catch (error) {
    return errorToResponse(error);
  }
}
