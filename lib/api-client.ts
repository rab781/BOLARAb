import { takeEarlyResponse } from "@/lib/early-data";

// Klien browser untuk /api/* milik sendiri. Upstream SportSRC tidak pernah dipanggil dari sini
// (code-conventions.md §9). Respons sudah divalidasi Zod di server, jadi cukup diberi tipe.

export type ApiMeta = {
  cachedAt: string;
  stale: boolean;
  quotaLow: boolean;
  /** Kuota SportSRC hari ini habis; data yang tampil adalah cache terakhir. */
  quotaExhausted?: boolean;
};

export type ApiResult<T> = {
  data: T;
  meta: ApiMeta;
};

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const NETWORK_MESSAGE = "Tidak bisa terhubung. Periksa koneksi internet lalu coba lagi.";

export async function fetchApi<T>(
  path: string,
  signal?: AbortSignal,
  headers: Record<string, string> = {},
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response =
      (await takeEarlyResponse(path)) ??
      (await fetch(path, { signal, headers: { Accept: "application/json", ...headers } }));
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("NETWORK_ERROR", 0, NETWORK_MESSAGE);
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(
      error?.code ?? "INTERNAL_ERROR",
      response.status,
      error?.message ?? "Terjadi kesalahan. Coba lagi.",
    );
  }
  return body as ApiResult<T>;
}

/** Error yang tidak akan berubah dengan mencoba ulang. */
export function isPermanentError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "MATCH_NOT_FOUND" ||
      error.code === "MATCH_LOCKED" ||
      error.code === "INVALID_QUERY")
  );
}

type QueryLike = { data?: { meta: ApiMeta } | undefined; error?: unknown };

/** Kuota habis menurut salah satu respons (meta) atau error 503 QUOTA_EXHAUSTED. */
export function isQuotaExhaustedIn(queries: QueryLike[]): boolean {
  return queries.some(
    (query) =>
      query.data?.meta.quotaExhausted === true ||
      (query.error instanceof ApiError && query.error.code === "QUOTA_EXHAUSTED"),
  );
}
