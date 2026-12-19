import { LRUCache } from "lru-cache";

import { runInBackground } from "@/lib/background";
import { QuotaExhaustedError } from "@/lib/sportsrc/errors";

// Cache bersama untuk semua respons upstream (design.md §4.2):
// - single-flight: permintaan bersamaan untuk kunci yang sama hanya memicu satu fetch
// - stale-while-revalidate: data basi disajikan dulu, diperbarui di latar
// - data basi disimpan sampai 24 jam sebagai cadangan saat kuota habis / upstream mati

export type CacheEntry<T> = {
  value: T;
  /** epoch ms saat data diambil dari upstream */
  storedAt: number;
  /** epoch ms saat data dianggap basi */
  freshUntil: number;
};

export interface CacheStore {
  get<T>(key: string): Promise<CacheEntry<T> | undefined>;
  set<T>(key: string, entry: CacheEntry<T>, retainSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
}

export type CachedResult<T> = {
  value: T;
  stale: boolean;
  /** ISO 8601 UTC */
  cachedAt: string;
  /** epoch ms saat data menjadi basi (untuk Cache-Control CDN) */
  freshUntil: number;
};

export type CachedOptions = {
  /** false = jangan panggil upstream (rem kuota); sajikan cache apa adanya. */
  allowFetch?: boolean;
  /**
   * true (bawaan): data basi langsung disajikan, pembaruan berjalan di latar.
   * false: tunggu data baru; data basi hanya dipakai bila pembaruan gagal atau kuota habis.
   * Untuk data yang tidak berguna setelah lewat waktu, mis. link stream yang kedaluwarsa.
   */
  serveStale?: boolean;
};

type Ttl<T> = number | ((value: T) => number);

const RETAIN_SECONDS = 24 * 60 * 60;

export function createMemoryStore(max = 500): CacheStore {
  const lru = new LRUCache<string, CacheEntry<unknown>>({ max });
  return {
    async get<T>(key: string) {
      return lru.get(key) as CacheEntry<T> | undefined;
    },
    async set<T>(key: string, entry: CacheEntry<T>, retainSeconds: number) {
      lru.set(key, entry as CacheEntry<unknown>, { ttl: retainSeconds * 1000 });
    },
    async delete(key: string) {
      lru.delete(key);
    },
    async clear() {
      lru.clear();
    },
  };
}

let store: CacheStore = createMemoryStore();
let keyPrefix = "";
const inFlight = new Map<string, Promise<CacheEntry<unknown>>>();

/** Dipanggil sekali saat start (lib/server-init.ts) untuk memilih memori/Redis. */
export function configureCache(options: { store?: CacheStore; prefix?: string }) {
  if (options.store) store = options.store;
  if (options.prefix !== undefined) keyPrefix = options.prefix;
}

export async function cached<T>(
  key: string,
  ttlSeconds: Ttl<T>,
  fetcher: () => Promise<T>,
  options: CachedOptions = {},
): Promise<CachedResult<T>> {
  const fullKey = keyPrefix + key;
  const allowFetch = options.allowFetch ?? true;
  const entry = await store.get<T>(fullKey);
  const now = Date.now();

  if (entry && entry.freshUntil > now) return toResult(entry, false);

  if (entry) {
    if (allowFetch && options.serveStale === false) {
      try {
        return toResult(await refresh(fullKey, ttlSeconds, fetcher), false);
      } catch {
        return toResult(entry, true); // upstream gagal: data lama lebih baik daripada error
      }
    }
    if (allowFetch) {
      // Perbarui di latar (after() di server); kegagalan dicatat, data lama tetap disajikan.
      runInBackground("cache", () => refresh(fullKey, ttlSeconds, fetcher));
    }
    return toResult(entry, true);
  }

  if (!allowFetch) throw new QuotaExhaustedError("Kuota habis dan tidak ada data cache");

  return toResult(await refresh(fullKey, ttlSeconds, fetcher), false);
}

/**
 * Negative cache: ingat bahwa kunci ini menghasilkan "tidak ada" (mis. detail 404) agar id acak
 * yang diulang tidak terus memanggil upstream (security-policies.md §7). Menyimpan kode alasannya.
 */
export async function rememberMissing(key: string, reason: string, seconds: number) {
  const now = Date.now();
  const entry: CacheEntry<string> = {
    value: reason,
    storedAt: now,
    freshUntil: now + seconds * 1000,
  };
  await store.set(`${keyPrefix}missing:${key}`, entry, seconds);
}

/** Kode alasan jika kunci masih tercatat "tidak ada", atau null. */
export async function getRememberedMissing(key: string): Promise<string | null> {
  const entry = await store.get<string>(`${keyPrefix}missing:${key}`);
  return entry && entry.freshUntil > Date.now() ? entry.value : null;
}

function refresh<T>(fullKey: string, ttlSeconds: Ttl<T>, fetcher: () => Promise<T>) {
  const running = inFlight.get(fullKey);
  if (running) return running as Promise<CacheEntry<T>>;

  const promise = (async () => {
    try {
      const value = await fetcher();
      const storedAt = Date.now();
      const ttl = typeof ttlSeconds === "function" ? ttlSeconds(value) : ttlSeconds;
      const entry: CacheEntry<T> = {
        value,
        storedAt,
        freshUntil: Number.isFinite(ttl) ? storedAt + ttl * 1000 : Number.MAX_SAFE_INTEGER,
      };
      await store.set(fullKey, entry, RETAIN_SECONDS);
      return entry;
    } finally {
      inFlight.delete(fullKey);
    }
  })();

  inFlight.set(fullKey, promise as Promise<CacheEntry<unknown>>);
  return promise;
}

function toResult<T>(entry: CacheEntry<T>, stale: boolean): CachedResult<T> {
  return {
    value: entry.value,
    stale,
    cachedAt: new Date(entry.storedAt).toISOString(),
    freshUntil: entry.freshUntil,
  };
}

/** Hanya untuk tes. */
export async function resetCacheForTests() {
  inFlight.clear();
  store = createMemoryStore();
  keyPrefix = "";
}
