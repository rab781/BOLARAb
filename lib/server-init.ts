import "server-only";

import { configureCache } from "@/lib/cache";
import { createRedisStore } from "@/lib/cache-redis";
import { getEnv } from "@/lib/env";

let initialized = false;

/** Validasi env dan pilih driver cache. Aman dipanggil berkali-kali. */
export function ensureServerInit() {
  if (initialized) return;
  const env = getEnv();

  if (env.CACHE_DRIVER === "redis" && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    configureCache({
      store: createRedisStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN),
      prefix: env.CACHE_PREFIX,
    });
  } else {
    configureCache({ prefix: env.CACHE_PREFIX });
  }

  initialized = true;
}

/** Hanya untuk tes. */
export function resetServerInitForTests() {
  initialized = false;
}
