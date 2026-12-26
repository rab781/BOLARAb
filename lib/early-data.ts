// Mengambil data yang sudah diminta public/early-data.js.

/** Lewat dari ini data dianggap basi dan diminta ulang. */
const MAX_AGE_MS = 10_000;

type EarlyData = Record<string, { response: Promise<Response>; startedAt: number } | undefined>;

declare global {
  interface Window {
    __bolarabEarlyData?: EarlyData;
  }
}

/** Hanya sekali per alamat. null = tidak ada, basi, atau gagal: minta seperti biasa. */
export async function takeEarlyResponse(path: string): Promise<Response | null> {
  if (typeof window === "undefined") return null;
  const entry = window.__bolarabEarlyData?.[path];
  if (!entry) return null;
  delete window.__bolarabEarlyData![path];
  if (Date.now() - entry.startedAt > MAX_AGE_MS) return null;
  try {
    const response = await entry.response;
    return response.ok ? response : null;
  } catch {
    return null;
  }
}
