// Browser meminta data laga bersamaan dengan HTML, tanpa menunggu JavaScript (task.md T5.3).
// Header Link, bukan <link> di komponen: Next ikut menjalankan preload di komponen saat prefetch
// tautan, sehingga setiap halaman akan meminta data beranda. Dipakai next.config.ts.
import type { NextConfig } from "next";

import { matchesPath } from "./api-paths";

type HeaderRule = Awaited<ReturnType<NonNullable<NextConfig["headers"]>>>[number];

/** crossorigin wajib agar cocok dengan fetch() di lib/api-client.ts. */
const preload = (path: string) => `<${path}>; rel=preload; as=fetch; crossorigin=anonymous`;

const rule = (source: string, ...paths: string[]): HeaderRule => ({
  source,
  headers: [{ key: "Link", value: paths.map(preload).join(", ") }],
});

export function buildPreloadHeaders(): HeaderRule[] {
  // Dengan ?tanggal, daftar yang diminta bergantung pada hari ini di browser: tidak di-preload.
  const missing: HeaderRule["missing"] = [{ type: "query", key: "tanggal" }];
  return [
    rule("/", matchesPath("live"), matchesPath("upcoming")),
    { ...rule("/jadwal", matchesPath("upcoming")), missing },
    { ...rule("/hasil", matchesPath("finished")), missing },
    rule("/match/:id", "/api/match/:id"),
  ];
}
