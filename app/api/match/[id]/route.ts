import { z } from "zod";

import { cached } from "@/lib/cache";
import { getEnv } from "@/lib/env";
import { errorToResponse, fail, ok } from "@/lib/http/respond";
import { canCallUpstream } from "@/lib/quota";
import { ensureServerInit } from "@/lib/server-init";
import { getDetail } from "@/lib/sportsrc/client";
import { detailTtlSeconds, toMatchDetail } from "@/lib/sportsrc/mappers";

// GET /api/match/[id] — detail laga + link stream (api-standards.md §2).
// TTL mengikuti expiresAt link (design.md §3.2): tiket tidak terikat penonton,
// jadi satu hasil boleh dipakai bersama semua penonton sampai hampir kedaluwarsa.

const paramsSchema = z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/) });

export async function GET(_request: Request, ctx: RouteContext<"/api/match/[id]">) {
  const parsed = paramsSchema.safeParse(await ctx.params);
  if (!parsed.success) {
    return fail("INVALID_QUERY", "id tidak valid", 400, { details: { field: "id" } });
  }
  const { id } = parsed.data;

  try {
    ensureServerInit();
    const env = getEnv();

    const result = await cached(
      `detail:${id}`,
      (detail) => detailTtlSeconds(detail),
      async () =>
        toMatchDetail(await getDetail(id), {
          embedHosts: env.EMBED_HOSTS,
          imageHosts: env.IMAGE_HOSTS,
        }),
      { allowFetch: canCallUpstream("detail") },
    );

    // Link stream tidak boleh di-cache CDN lebih lama dari masa berlakunya.
    return ok(result.value, result, { ttlSeconds: Math.min(60, detailTtlSeconds(result.value)) });
  } catch (error) {
    return errorToResponse(error);
  }
}
