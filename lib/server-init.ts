import "server-only";

import { after } from "next/server";

import { configureBackground } from "@/lib/background";
import { configureCache } from "@/lib/cache";
import { createRedisQuotaStore, createRedisStore } from "@/lib/cache-redis";
import { getEnv } from "@/lib/env";
import { configureQuotaStore, syncQuota } from "@/lib/quota";
import {
  configureRateLimiter,
  createMemoryRateLimiter,
  createRedisRateLimiter,
  guardApiRequest,
} from "@/lib/rate-limit";

let initialized = false;

/** Validasi env dan pilih driver cache & kuota. Aman dipanggil berkali-kali. */
export function ensureServerInit() {
  if (initialized) return;
  const env = getEnv();
  // Kerja di latar harus lewat after(): tanpa itu Vercel membekukannya setelah respons terkirim.
  configureBackground((task) => after(task));
  // Garam HMAC IP: rahasia admin jika ada, agar hash tidak bisa dicocokkan ulang dengan daftar IP.
  const rateLimitSalt = env.ADMIN_TOKEN ?? env.CACHE_PREFIX;

  if (env.CACHE_DRIVER === "redis" && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    configureCache({
      store: createRedisStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN),
      prefix: env.CACHE_PREFIX,
    });
    configureQuotaStore(
      createRedisQuotaStore(
        env.UPSTASH_REDIS_REST_URL,
        env.UPSTASH_REDIS_REST_TOKEN,
        env.CACHE_PREFIX,
      ),
    );
    configureRateLimiter(
      createRedisRateLimiter(
        env.UPSTASH_REDIS_REST_URL,
        env.UPSTASH_REDIS_REST_TOKEN,
        env.CACHE_PREFIX,
      ),
      rateLimitSalt,
    );
  } else {
    configureCache({ prefix: env.CACHE_PREFIX });
    configureQuotaStore(null);
    configureRateLimiter(createMemoryRateLimiter(), rateLimitSalt);
  }

  initialized = true;
}

/**
 * Dipanggil di awal setiap route /api/*: init, tolak request lintas situs / melewati rate limit,
 * lalu selaraskan kuota dari Redis. Mengembalikan Response jika request harus ditolak.
 */
export async function prepareRequest(request: Request): Promise<Response | null> {
  ensureServerInit();
  const rejection = await guardApiRequest(request);
  if (rejection) return rejection;
  await syncQuota();
  return null;
}

/** Hanya untuk tes. */
export function resetServerInitForTests() {
  initialized = false;
}
