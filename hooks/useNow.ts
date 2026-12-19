"use client";

import { useCallback, useSyncExternalStore } from "react";

// Jam yang berdetak untuk countdown. Bukan polling data (itu tugas TanStack Query).
//
// Memakai useSyncExternalStore, bukan useState(Date.now): dengan cacheComponents, Date.now()
// saat render ikut dievaluasi ketika prerender dan build gagal. Di server (dan saat hydrate)
// nilainya 0; komponen yang memakai jam hanya tampil setelah data dimuat di browser.
// Satu timer per interval dipakai bersama semua komponen, dan berhenti saat tidak ada pelanggan
// (termasuk saat rute disembunyikan Activity).

type Clock = {
  now: number;
  timer: ReturnType<typeof setInterval> | undefined;
  listeners: Set<() => void>;
};

const clocks = new Map<number, Clock>();

function getClock(intervalMs: number): Clock {
  let clock = clocks.get(intervalMs);
  if (!clock) {
    clock = { now: 0, timer: undefined, listeners: new Set() };
    clocks.set(intervalMs, clock);
  }
  return clock;
}

function subscribe(intervalMs: number, listener: () => void) {
  const clock = getClock(intervalMs);
  clock.listeners.add(listener);
  if (clock.timer === undefined) {
    clock.now = Date.now();
    clock.timer = setInterval(() => {
      clock.now = Date.now();
      clock.listeners.forEach((notify) => notify());
    }, intervalMs);
  }
  return () => {
    clock.listeners.delete(listener);
    if (clock.listeners.size === 0) {
      clearInterval(clock.timer);
      clock.timer = undefined;
    }
  };
}

function getSnapshot(intervalMs: number): number {
  const clock = getClock(intervalMs);
  // Belum ada pelanggan (render pertama di browser): pakai waktu sekarang, lalu tahan nilainya
  // agar snapshot stabil antar panggilan sampai timer berdetak.
  if (clock.timer === undefined && Date.now() - clock.now >= intervalMs) clock.now = Date.now();
  return clock.now;
}

const getServerSnapshot = () => 0;

export function useNow(intervalMs = 1000): number {
  const subscribeClock = useCallback(
    (listener: () => void) => subscribe(intervalMs, listener),
    [intervalMs],
  );
  const getClockSnapshot = useCallback(() => getSnapshot(intervalMs), [intervalMs]);
  return useSyncExternalStore(subscribeClock, getClockSnapshot, getServerSnapshot);
}
