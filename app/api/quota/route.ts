import { createHash, timingSafeEqual } from "node:crypto";

import { cached } from "@/lib/cache";
import { getEnv } from "@/lib/env";
import { errorToResponse, fail, ok } from "@/lib/http/respond";
import { recordRemaining } from "@/lib/quota";
import { prepareRequest } from "@/lib/server-init";
import { getAccount } from "@/lib/sportsrc/client";
import { toQuotaInfo } from "@/lib/sportsrc/mappers";

// GET /api/quota — pemakaian kuota SportSRC, khusus admin (api-standards.md §6.3).
// Endpoint account tidak memakan kuota.

const TTL_SECONDS = 5 * 60;

function isAuthorized(request: Request, adminToken: string | undefined) {
  if (!adminToken) return false;
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  // Bandingkan hash agar panjang buffer selalu sama; perbandingan waktu-konstan (security-policies.md §2)
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(adminToken).digest();
  return provided.length > 0 && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  try {
    const rejection = await prepareRequest(request);
    if (rejection) return rejection;
    const env = getEnv();
    if (!isAuthorized(request, env.ADMIN_TOKEN)) {
      return fail("UNAUTHORIZED", "Token admin tidak valid", 401);
    }

    const result = await cached("account", TTL_SECONDS, async () => {
      const info = toQuotaInfo(await getAccount());
      if (info.remaining !== null) recordRemaining(info.remaining);
      return info;
    });

    return ok(result.value, result); // tanpa ttlSeconds → Cache-Control: no-store
  } catch (error) {
    return errorToResponse(error);
  }
}
