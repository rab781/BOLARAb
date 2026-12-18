// Pelacak sisa kuota SportSRC (1.000 request/hari, reset 00:00 UTC) dan "rem kuota"
// (design.md §4.2, security-policies.md §7).
// Disimpan di memori per instance. Fase 3 (task.md T3.4) memindahkannya ke Redis.

const LOW_THRESHOLD = 100;
const CRITICAL_THRESHOLD = 50;

export type UpstreamKind = "live" | "detail" | "other";

type QuotaState = { remaining: number; utcDay: string };

let state: QuotaState | null = null;

function utcDay(now: number) {
  return new Date(now).toISOString().slice(0, 10);
}

/** Sisa kuota terakhir yang diketahui hari ini (UTC), atau null jika belum diketahui. */
export function getRemaining(now: number = Date.now()): number | null {
  if (!state || state.utcDay !== utcDay(now)) return null;
  return state.remaining;
}

export function recordRemaining(remaining: number, now: number = Date.now()) {
  if (!Number.isFinite(remaining)) return;
  state = { remaining: Math.max(0, Math.floor(remaining)), utcDay: utcDay(now) };
}

export function isQuotaLow(now: number = Date.now()) {
  const remaining = getRemaining(now);
  return remaining !== null && remaining < LOW_THRESHOLD;
}

export function isQuotaExhausted(now: number = Date.now()) {
  return getRemaining(now) === 0;
}

/** Pengali TTL cache: 1× normal, 2× jika kuota menipis, ∞ (jangan ambil ulang) jika habis. */
export function ttlMultiplier(now: number = Date.now()): number {
  const remaining = getRemaining(now);
  if (remaining === null) return 1;
  if (remaining <= 0) return Number.POSITIVE_INFINITY;
  if (remaining < LOW_THRESHOLD) return 2;
  return 1;
}

/** Bolehkah memanggil upstream untuk jenis data ini? Di bawah 50 hanya live & detail. */
export function canCallUpstream(kind: UpstreamKind, now: number = Date.now()): boolean {
  const remaining = getRemaining(now);
  if (remaining === null) return true;
  if (remaining <= 0) return false;
  if (remaining < CRITICAL_THRESHOLD) return kind === "live" || kind === "detail";
  return true;
}

/** Hanya untuk tes. */
export function resetQuotaForTests() {
  state = null;
}
