// Pengaturan next/image untuk logo dari CDN penyedia. Dipakai next.config.ts.
import type { NextConfig } from "next";

/** Hanya host IMAGE_HOSTS yang boleh diperkecil, agar /_next/image tidak jadi proxy terbuka. */
export function buildImageConfig(hosts: string[]): NonNullable<NextConfig["images"]> {
  return {
    // Lokal tanpa IMAGE_HOSTS: logo dimuat langsung dari CDN.
    unoptimized: hosts.length === 0,
    remotePatterns: hosts.flatMap((host) => [
      { protocol: "https" as const, hostname: host },
      { protocol: "https" as const, hostname: `**.${host}` },
    ]),
    maximumRedirects: 0,
    // Logo tampil 16–56 px. Dua ukuran saja, karena Vercel membatasi jumlah gambar yang diubah.
    imageSizes: [64, 128],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  };
}
