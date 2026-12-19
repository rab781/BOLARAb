import "server-only";

import { Redis } from "@upstash/redis";

import type { CacheEntry, CacheStore } from "@/lib/cache";
import type { QuotaState, QuotaStore } from "@/lib/quota";

// Adapter Upstash Redis untuk production (task.md T3.3): cache bertahan antar instance serverless.

export function createRedisStore(url: string, token: string): CacheStore {
  const redis = new Redis({ url, token });
  return {
    async get<T>(key: string) {
      const entry = await redis.get<CacheEntry<T>>(key);
      return entry ?? undefined;
    },
    async set<T>(key: string, entry: CacheEntry<T>, retainSeconds: number) {
      await redis.set(key, entry, { ex: retainSeconds });
    },
    async delete(key: string) {
      await redis.del(key);
    },
    async clear() {
      throw new Error(
        "clear() tidak didukung di Redis; hapus kunci per prefix lewat konsol Upstash",
      );
    },
  };
}

/** Penyimpanan sisa kuota bersama antar instance (task.md T3.4). Kunci kedaluwarsa setelah 2 hari. */
export function createRedisQuotaStore(url: string, token: string, prefix: string): QuotaStore {
  const redis = new Redis({ url, token });
  const key = `${prefix}quota`;
  return {
    async load() {
      return (await redis.get<QuotaState>(key)) ?? null;
    },
    async save(state) {
      await redis.set(key, state, { ex: 2 * 24 * 60 * 60 });
    },
  };
}
