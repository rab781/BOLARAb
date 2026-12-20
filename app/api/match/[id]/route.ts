import { z } from "zod";

import { cached, getRememberedMissing, rememberMissing } from "@/lib/cache";
import { getEnv } from "@/lib/env";
import { errorToResponse, fail, ok } from "@/lib/http/respond";
import { canCallUpstream } from "@/lib/quota";
import { prepareRequest } from "@/lib/server-init";
import { getDetail } from "@/lib/sportsrc/client";
import { NotFoundError, PremiumOnlyError } from "@/lib/sportsrc/errors";
import { detailTtlSeconds, toMatchDetail } from "@/lib/sportsrc/mappers";

// GET /api/match/[id] — detail laga + link stream (api-standards.md §2).
// TTL mengikuti expiresAt link (design.md §3.2): tiket tidak terikat penonton,
// jadi satu hasil boleh dipakai bersama semua penonton sampai hampir kedaluwarsa.

const paramsSchema = z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/) });

/** 404/terkunci diingat 10 menit (security-policies.md §7, task.md T3.6). */
const MISSING_TTL_SECONDS = 10 * 60;

export async function GET(request: Request, ctx: RouteContext<"/api/match/[id]">) {
  const parsed = paramsSchema.safeParse(await ctx.params);
  if (!parsed.success) {
    return fail("INVALID_QUERY", "id tidak valid", 400, { details: { field: "id" } });
  }
  const { id } = parsed.data;

  try {
    const rejection = await prepareRequest(request);
    if (rejection) return rejection;
    const env = getEnv();

    const missing = await getRememberedMissing(`detail:${id}`);
    if (missing === "locked") return errorToResponse(new PremiumOnlyError("negative cache"));
    if (missing === "not_found") return errorToResponse(new NotFoundError("negative cache"));

    const result = await cached(
      `detail:${id}`,
      (detail) => detailTtlSeconds(detail),
      async () =>
        toMatchDetail(await getDetail(id), {
          embedHosts: env.EMBED_HOSTS,
          imageHosts: env.IMAGE_HOSTS,
        }),
      // Link stream basi tidak bisa diputar: tunggu link baru, jangan sajikan yang lama dulu.
      { allowFetch: canCallUpstream("detail"), serveStale: false },
    );

    // no-store: link stream hanya berlaku ±5 menit. Cache CDN (apalagi stale-while-revalidate)
    // bisa mengirim link yang sudah kedaluwarsa; cache bersama di Redis sudah melindungi kuota.
    return ok(result.value, result);
  } catch (error) {
    if (error instanceof PremiumOnlyError || error instanceof NotFoundError) {
      const reason = error instanceof PremiumOnlyError ? "locked" : "not_found";
      await rememberMissing(`detail:${id}`, reason, MISSING_TTL_SECONDS).catch(() => undefined);
    }
    return errorToResponse(error);
  }
}
