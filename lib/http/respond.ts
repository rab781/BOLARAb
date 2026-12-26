import { isQuotaExhausted, isQuotaLow } from "@/lib/quota";
import {
  NotFoundError,
  PremiumOnlyError,
  QuotaExhaustedError,
  UpstreamError,
  UpstreamTimeoutError,
} from "@/lib/sportsrc/errors";

// Format respons API internal (api-standards.md §3–§5).

export type ErrorCode =
  | "INVALID_QUERY"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "MATCH_NOT_FOUND"
  | "MATCH_LOCKED"
  | "METHOD_NOT_ALLOWED"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "QUOTA_EXHAUSTED"
  | "UPSTREAM_TIMEOUT"
  | "INTERNAL_ERROR";

const RETRYABLE: ReadonlySet<ErrorCode> = new Set([
  "RATE_LIMITED",
  "UPSTREAM_ERROR",
  "QUOTA_EXHAUSTED",
  "UPSTREAM_TIMEOUT",
]);

export type ResponseMeta = {
  cachedAt: string;
  stale: boolean;
};

/**
 * Masa tenggang CDN setelah s-maxage habis. Dibuat pendek: CDN menyajikan salinan basi selama
 * memperbarui, dan masa tenggang panjang membuat skor dan daftar laga tertinggal lama.
 */
const STALE_GRACE_SECONDS = 30;

type OkOptions = {
  /** Untuk header Cache-Control. Tanpa nilai = no-store. */
  ttlSeconds?: number;
};

export function ok<T>(data: T, meta: ResponseMeta, options: OkOptions = {}) {
  const ttl = options.ttlSeconds;
  const seconds = ttl !== undefined && Number.isFinite(ttl) ? Math.floor(ttl) : 0;
  // Aturan CDN di header sendiri: browser ikut mematuhi stale-while-revalidate di Cache-Control,
  // sehingga data preload diminta dua kali dan polling bisa menerima salinan basi.
  const headers: Record<string, string> =
    seconds > 0
      ? {
          "Cache-Control": "public, max-age=0",
          "CDN-Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${Math.min(STALE_GRACE_SECONDS, seconds)}`,
        }
      : { "Cache-Control": "no-store" };

  return Response.json(
    {
      data,
      meta: {
        cachedAt: meta.cachedAt,
        stale: meta.stale,
        quotaLow: isQuotaLow(),
        quotaExhausted: isQuotaExhausted(),
      },
    },
    { headers },
  );
}

type FailOptions = {
  details?: Record<string, unknown>;
  retryAfterSeconds?: number;
};

export function fail(code: ErrorCode, message: string, status: number, options: FailOptions = {}) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (options.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(Math.ceil(options.retryAfterSeconds));
  }
  return Response.json(
    {
      error: {
        code,
        message,
        retryable: RETRYABLE.has(code),
        ...(options.details ? { details: options.details } : {}),
      },
    },
    { status, headers },
  );
}

/** Memetakan error dari lib/ ke respons. Pesan upstream mentah tidak diteruskan ke klien. */
export function errorToResponse(error: unknown) {
  if (error instanceof NotFoundError) {
    return fail("MATCH_NOT_FOUND", "Pertandingan tidak ditemukan atau tidak punya stream", 404);
  }
  if (error instanceof PremiumOnlyError) {
    // Dikirim sebagai 404 agar klien tidak mengira masalah izin (api-standards.md §4)
    return fail("MATCH_LOCKED", "Pertandingan ini tidak tersedia di paket saat ini", 404);
  }
  if (error instanceof QuotaExhaustedError) {
    return fail("QUOTA_EXHAUSTED", "Kuota data hari ini habis, coba lagi nanti", 503, {
      retryAfterSeconds: secondsUntilUtcMidnight(),
    });
  }
  if (error instanceof UpstreamTimeoutError) {
    return fail("UPSTREAM_TIMEOUT", "Penyedia data terlalu lama merespons", 504);
  }
  if (error instanceof UpstreamError) {
    console.error("[upstream]", error.message);
    return fail("UPSTREAM_ERROR", "Penyedia data sedang bermasalah", 502);
  }
  console.error("[internal]", error);
  return fail("INTERNAL_ERROR", "Terjadi kesalahan di server", 500);
}

function secondsUntilUtcMidnight(now: number = Date.now()) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return Math.max(1, Math.round((next.getTime() - now) / 1000));
}
