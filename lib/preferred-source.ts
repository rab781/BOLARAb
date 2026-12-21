import type { StreamSource } from "@/lib/types";

// Server stream terakhir yang dipilih pengguna (task.md T4.6), berlaku untuk semua laga.
// Yang disimpan nama penyedianya ("PPV"), bukan nomornya: "Stream 2" bisa berbeda penyedia
// di tiap laga.

export const PREFERRED_SOURCE_KEY = "bolarab:sumber";

/** null juga saat di server atau localStorage diblokir browser. */
export function readPreferredProvider(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PREFERRED_SOURCE_KEY);
  } catch {
    return null;
  }
}

export function savePreferredProvider(provider: string) {
  try {
    window.localStorage.setItem(PREFERRED_SOURCE_KEY, provider);
  } catch {
    // Penyimpanan diblokir atau penuh: pilihan tetap berlaku di halaman ini.
  }
}

/** Sumber dari penyedia pilihan; null jika laga ini tidak memilikinya. */
export function preferredSourceId(sources: StreamSource[], provider: string | null): string | null {
  if (!provider) return null;
  return sources.find((source) => source.provider === provider)?.id ?? null;
}
