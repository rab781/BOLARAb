import "server-only";

import { createHmac } from "node:crypto";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { LRUCache } from "lru-cache";

import { fail } from "@/lib/http/respond";

// Perlindungan /api/* (security-policies.md §7, task.md T3.6):
// - tolak request lintas situs (hotlink situs lain memakai proxy kita)
// - 60 request/menit per IP, sliding window → 429 + Retry-After
// IP tidak pernah disimpan mentah: di-HMAC dengan garam harian (security-policies.md §10).

export const RATE_LIMIT_PER_MINUTE = 60;
const WINDOW_MS = 60_000;

export type RateLimitResult = { success: boolean; /** epoch ms */ reset: number };

export interface RateLimiter {
  limit(id: string): Promise<RateLimitResult>;
}

/** Per instance; dipakai lokal/CI. Production memakai Redis agar batas berlaku lintas instance. */
export function createMemoryRateLimiter(
  max = RATE_LIMIT_PER_MINUTE,
  windowMs = WINDOW_MS,
): RateLimiter {
  const hits = new LRUCache<string, number[]>({ max: 10_000 });
  return {
    async limit(id) {
      const now = Date.now();
      const recent = (hits.get(id) ?? []).filter((at) => now - at < windowMs);
      if (recent.length >= max) {
        hits.set(id, recent);
        return { success: false, reset: recent[0]! + windowMs };
      }
      recent.push(now);
      hits.set(id, recent);
      return { success: true, reset: now + windowMs };
    },
  };
}

export function createRedisRateLimiter(url: string, token: string, prefix: string): RateLimiter {
  const ratelimit = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(RATE_LIMIT_PER_MINUTE, "1 m"),
    prefix: `${prefix}rl`,
  });
  return {
    async limit(id) {
      const { success, reset } = await ratelimit.limit(id);
      return { success, reset };
    },
  };
}

let limiter: RateLimiter = createMemoryRateLimiter();
let salt = "";

export function configureRateLimiter(next: RateLimiter, secret: string) {
  limiter = next;
  salt = secret;
}

function clientIp(request: Request): string {
  // Vercel mengisi x-forwarded-for; entri pertama = IP klien.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export function clientId(request: Request, now: number = Date.now()): string {
  const day = new Date(now).toISOString().slice(0, 10);
  return createHmac("sha256", `${salt}:${day}`)
    .update(clientIp(request))
    .digest("hex")
    .slice(0, 32);
}

/** null = boleh lanjut; Response = tolak dengan respons ini. */
export async function guardApiRequest(request: Request): Promise<Response | null> {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return fail("FORBIDDEN", "Akses dari situs lain tidak diizinkan", 403);
  }

  let result: RateLimitResult;
  try {
    result = await limiter.limit(clientId(request));
  } catch (error) {
    // Redis bermasalah: jangan blokir pengguna; cache & rem kuota tetap melindungi upstream.
    console.error("[rate-limit] gagal", error);
    return null;
  }

  if (!result.success) {
    return fail("RATE_LIMITED", "Terlalu banyak permintaan. Coba lagi sebentar lagi.", 429, {
      retryAfterSeconds: Math.max(1, (result.reset - Date.now()) / 1000),
    });
  }
  return null;
}
