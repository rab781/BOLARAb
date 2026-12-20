// Pelacak sisa kuota SportSRC (1.000 request/hari, reset 00:00 UTC) dan "rem kuota"
// (design.md §4.2, security-policies.md §7).
//
// Nilai dibaca sinkron dari memori agar rem kuota murah dipanggil di mana saja. Di production
// (Redis) tiap instance serverless menyelaraskan memorinya dengan Redis lewat syncQuota(), dan
// setiap nilai baru ditulis balik (task.md T3.4). Dalam satu hari UTC sisa kuota hanya bisa turun,
// jadi saat dua sumber berbeda, nilai terkecil yang dipakai.

import { runInBackground } from "@/lib/background";

const LOW_THRESHOLD = 100;
const CRITICAL_THRESHOLD = 50;

export type UpstreamKind = "live" | "detail" | "other";

export type QuotaState = { remaining: number; utcDay: string };

export interface QuotaStore {
  load(): Promise<QuotaState | null>;
  save(state: QuotaState): Promise<void>;
}

/** Jarak minimum antar-baca Redis per instance. */
const SYNC_INTERVAL_MS = 30_000;

let state: QuotaState | null = null;
let store: QuotaStore | null = null;
let lastSyncAt = 0;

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
  const saved = state;
  const shared = store;
  if (shared) runInBackground("quota", () => shared.save(saved));
}

/** Pasang penyimpanan bersama (Redis). null = hanya memori. */
export function configureQuotaStore(next: QuotaStore | null) {
  store = next;
  lastSyncAt = 0;
}

/** Selaraskan memori dengan penyimpanan bersama; paling sering sekali per 30 dtk per instance. */
export async function syncQuota(now: number = Date.now()) {
  if (!store || now - lastSyncAt < SYNC_INTERVAL_MS) return;
  lastSyncAt = now;
  try {
    const remote = await store.load();
    if (!remote || remote.utcDay !== utcDay(now)) return;
    const local = getRemaining(now);
    if (local === null || remote.remaining < local) state = remote;
  } catch (error) {
    // Redis bermasalah: lanjut dengan nilai memori, jangan gagalkan request.
    console.error("[quota] gagal membaca", error);
  }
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
  store = null;
  lastSyncAt = 0;
}
