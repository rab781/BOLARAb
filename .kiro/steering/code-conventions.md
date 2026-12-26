---
inclusion: always
---

# Konvensi Kode — BOLARAb

Stack: **Next.js 16 (App Router) · TypeScript strict · Tailwind CSS · Zod · TanStack Query · date-fns(-tz)** (design.md §4.1).
Bahasa kode (nama variabel, fungsi, file) **Inggris**. Teks UI, pesan error ke pengguna, dan nama tes **Bahasa Indonesia**.

---

## 1. Struktur direktori

Tanpa folder `src/`. Struktur ini memperluas design.md §5 dan menjadi acuan tunggal.

```
bolarab/
├─ app/                          # routing saja: page, layout, route handler, loading, error
│  ├─ layout.tsx
│  ├─ page.tsx                   # Beranda
│  ├─ jadwal/page.tsx
│  ├─ hasil/page.tsx
│  ├─ favorit/page.tsx
│  ├─ liga/[slug]/page.tsx
│  ├─ match/[id]/page.tsx
│  ├─ admin/quota/page.tsx
│  └─ api/
│     ├─ matches/route.ts
│     ├─ match/[id]/route.ts
│     └─ quota/route.ts
├─ components/
│  ├─ ui/                        # primitif tanpa logika domain: Button, Chip, Skeleton, Banner
│  ├─ match/                     # MatchCard, LeagueGroup, LiveBadge, TeamBadge, ScoreBoard
│  ├─ player/                    # StreamPlayer, SourcePicker
│  ├─ layout/                    # Header, BottomNav, DateStrip
│  └─ states/                    # EmptyState, ErrorState
├─ hooks/                        # useMatches, useMatchDetail, useFavorites (klien)
├─ lib/
│  ├─ sportsrc/                  # SATU-SATUNYA tempat yang tahu bentuk API SportSRC
│  │  ├─ client.ts               # server-only
│  │  ├─ schemas.ts              # Zod schema respons upstream
│  │  ├─ mappers.ts              # upstream → tipe domain internal
│  │  └─ fixtures-client.ts      # sumber data saat SPORTSRC_MODE=fixtures
│  ├─ http/respond.ts            # ok() / fail()
│  ├─ cache.ts
│  ├─ quota.ts
│  ├─ rate-limit.ts
│  ├─ features.ts                # feature flag endpoint Premium
│  ├─ env.ts                     # validasi env dengan Zod
│  ├─ time.ts
│  └─ types.ts                   # tipe domain internal (Match, League, Source, …)
├─ fixtures/                     # lihat testing-standards.md
├─ tests/                        # setup, msw, factories, e2e
├─ scripts/smoke.ts
└─ public/
```

Aturan ketergantungan (dari atas boleh mengimpor ke bawah, tidak sebaliknya):

```
app/  →  components/  →  hooks/  →  lib/
app/api/  →  lib/            (route handler tidak mengimpor components/ atau hooks/)
components/ui/  ✗→ components/match|player|layout   (primitif tidak tahu domain)
lib/sportsrc/*  hanya diimpor oleh app/api/** dan lib/** server-side
```

---

## 2. Penamaan

| Hal | Gaya | Contoh |
|---|---|---|
| Komponen React & file-nya | `PascalCase` | `MatchCard.tsx` → `export function MatchCard` |
| File non-komponen | `kebab-case` | `rate-limit.ts`, `respond.ts` |
| Hook | `useCamelCase`, file sama | `useFavorites.ts` |
| Variabel & fungsi | `camelCase`, fungsi diawali kata kerja | `getMatches`, `formatKickoff`, `isLive` |
| Boolean | awalan `is` / `has` / `should` / `can` | `isLocked`, `hasStream` |
| Konstanta modul | `UPPER_SNAKE_CASE` | `SPORTSRC_BASE_URL`, `LIVE_TTL_SECONDS` |
| Tipe & interface | `PascalCase`, tanpa awalan `I` | `Match`, `StreamSource` |
| Tipe upstream (mentah) | awalan `Upstream` | `UpstreamMatch`, `UpstreamDetail` |
| Zod schema | `camelCase` + `Schema` | `upstreamMatchSchema` → `type UpstreamMatch = z.infer<…>` |
| Kode error | `UPPER_SNAKE` | `MATCH_NOT_FOUND` |
| Env var | `UPPER_SNAKE` | `SPORTSRC_API_KEY` |
| Satuan waktu dalam nama | akhiran satuan | `ttlSeconds`, `pollIntervalMs` |
| Rute (URL halaman) | Bahasa Indonesia, kebab-case | `/jadwal`, `/hasil`, `/favorit` |

---

## 3. Urutan import

Dikelompokkan, dipisah satu baris kosong, diurutkan alfabetis di dalam grup (ditegakkan `eslint-plugin-import` / `simple-import-sort`):

```ts
// 1. Direktif & side-effect
import "server-only";

// 2. Bawaan Node / React / Next
import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";

// 3. Paket pihak ketiga
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

// 4. Internal absolut (alias @/) — lib → hooks → components
import { formatKickoff } from "@/lib/time";
import type { Match } from "@/lib/types";
import { useFavorites } from "@/hooks/useFavorites";
import { TeamBadge } from "@/components/match/TeamBadge";

// 5. Relatif (hanya file di folder yang sama)
import { scoreText } from "./score-text";

// 6. Style (jarang; Tailwind diutamakan)
```

- Selalu alias `@/` untuk lintas folder; `../` dilarang.
- `import type` untuk impor yang hanya tipe.
- Named export; **default export hanya** untuk file yang diwajibkan Next (`page.tsx`, `layout.tsx`, `error.tsx`, `loading.tsx`, `not-found.tsx`).

---

## 4. TypeScript

- `strict: true`, `noUncheckedIndexedAccess: true`.
- Dilarang `any`. Pakai `unknown` lalu persempit (biasanya lewat Zod).
- Data dari luar (SportSRC, query string, `localStorage`, env) **selalu** lewat Zod sebelum diberi tipe.
- Tipe domain (`lib/types.ts`) terpisah dari tipe upstream; komponen hanya mengenal tipe domain.
- Gunakan union literal, bukan `enum`: `type MatchStatus = "notstarted" | "inprogress" | …`.

---

## 5. Server vs Client Component

- Default **Server Component**. Tambahkan `"use client"` hanya jika butuh state, efek, event handler, atau API browser.
- Polling skor live, `SourcePicker`, `StreamPlayer`, `useFavorites` = client.
- Halaman server mengambil data awal lewat fungsi di `lib/` (memakai cache yang sama dengan `/api/*`), bukan `fetch("/api/…")` ke dirinya sendiri.
- Data dari server ke client lewat props / `HydrationBoundary` TanStack Query.

---

## 6. Contoh komponen ideal

```tsx
// components/match/MatchCard.tsx
"use client";

import Link from "next/link";

import { formatKickoff } from "@/lib/time";
import type { Match } from "@/lib/types";
import { LiveBadge } from "@/components/match/LiveBadge";
import { TeamBadge } from "@/components/match/TeamBadge";

type MatchCardProps = {
  match: Match;
  isFavorite?: boolean;
};

export function MatchCard({ match, isFavorite = false }: MatchCardProps) {
  const isLive = match.status === "inprogress";
  const isFinished = match.status === "finished";
  const canWatch = match.hasStream && !match.isLocked && !isFinished;

  return (
    <article
      aria-label={`${match.home.name} melawan ${match.away.name}`}
      className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-surface p-3"
    >
      <div className="flex flex-1 flex-col gap-1">
        <TeamRow team={match.home} score={match.score.home} />
        <TeamRow team={match.away} score={match.score.away} />
      </div>

      <div className="flex flex-col items-end gap-1 text-sm">
        {isLive && <LiveBadge text={match.statusText} />}
        {!isLive && !isFinished && <time dateTime={match.kickoff}>{formatKickoff(match.kickoff)}</time>}
        {isFinished && <span className="text-muted">FT</span>}

        {canWatch && (
          <Link href={`/match/${match.id}`} className="rounded-lg bg-accent px-3 py-2 font-medium text-black">
            Tonton
          </Link>
        )}
      </div>
    </article>
  );
}

function TeamRow({ team, score }: { team: Match["home"]; score: number | null }) {
  return (
    <div className="flex items-center gap-2">
      <TeamBadge team={team} size={20} />
      <span className="flex-1 truncate">{team.name}</span>
      <span className="tabular-nums font-semibold">{score ?? "-"}</span>
    </div>
  );
}
```

Ciri yang harus ditiru:
- Props diberi tipe `XxxProps` di atas komponen; default value di destrukturisasi.
- Turunan state dihitung sebagai `const` (`isLive`, `canWatch`), bukan `useState`/`useEffect`.
- Elemen semantik (`article`, `time`, `Link`), label aksesibel, target sentuh ≥ 44 px (`min-h-11`).
- Warna lewat token Tailwind (`bg-surface`, `text-muted`, `bg-accent`) dari design.md §7, bukan hex.
- Subkomponen kecil yang hanya dipakai di file itu boleh tinggal di file yang sama, tidak diekspor.
- Satu komponen utama per file, ≤ ~150 baris; jika lebih, pecah.

Contoh route handler ideal:

```ts
// app/api/match/[id]/route.ts
import { z } from "zod";

import { cached } from "@/lib/cache";
import { errorToResponse, fail, ok } from "@/lib/http/respond";
import { getDetail } from "@/lib/sportsrc/client";
import { detailTtlSeconds, toMatchDetail } from "@/lib/sportsrc/mappers";

const paramsSchema = z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/) });

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const parsed = paramsSchema.safeParse(await ctx.params);
  if (!parsed.success) return fail("INVALID_QUERY", "id tidak valid", 400);

  try {
    // TTL dihitung dari expiresAt respons: expiresAt − now − 60 dtk (design.md §4.2)
    const { value, stale, cachedAt } = await cached(
      `detail:${parsed.data.id}`,
      detailTtlSeconds,
      () => getDetail(parsed.data.id),
    );
    return ok(toMatchDetail(value), { stale, cachedAt });
  } catch (err) {
    return errorToResponse(err); // memetakan PremiumOnlyError/NotFoundError/… ke tabel api-standards.md §4
  }
}
```

---

## 7. Styling

- Tailwind utilitas langsung di JSX. Tanpa CSS Modules / styled-components.
- Token warna, radius, font didefinisikan sekali di `app/globals.css` (`@theme`, Tailwind v4) (design.md §7). **Tidak ada hex di komponen.**
- Gabung kelas kondisional dengan helper `cn()` (`clsx`) di `lib/cn.ts`. Helper ini tidak menyelesaikan konflik kelas; variasi disediakan lewat prop.
- Mobile-first: kelas dasar untuk HP, `sm:` `lg:` untuk layar besar.

---

## 8. Lain-lain

- **Format & lint**: Prettier (lebar 100, tanda kutip ganda, trailing comma) + ESLint `next/core-web-vitals` + `@typescript-eslint/strict`. Kode tidak di-commit jika `npm run lint` gagal.
- **Komentar**: jelaskan *mengapa*, bukan *apa*. Wajib berkomentar di aturan yang tidak jelas dari kode, mis. kenapa iframe tanpa `sandbox`.
- **Commit**: Conventional Commits — `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`, `ci:`. Contoh: `feat(player): ganti sumber stream`.
- **Branch**: `feat/<singkat>`, `fix/<singkat>`; `main` selalu bisa di-deploy.

---

## 9. Anti-pattern (jangan lakukan)

| ❌ Jangan | ✅ Lakukan |
|---|---|
| `fetch("https://api.sportsrc.org/…")` di komponen/hook/klien | Panggil `/api/*`; upstream hanya di `lib/sportsrc/client.ts` |
| Membaca `process.env.SPORTSRC_API_KEY` di luar `client.ts` / `env.ts` | Akses lewat `lib/env.ts` di server saja |
| Memberi prefix `NEXT_PUBLIC_` pada rahasia | Rahasia tanpa prefix, server-only |
| Route handler memanggil upstream tanpa `cached()` | Selalu lewat `cached()` |
| Menyimpan `embedUrl` di `localStorage` / state jangka panjang | Ambil ulang dari `/api/match/[id]` saat Tonton ditekan |
| `<iframe sandbox …>` atau `referrerPolicy="no-referrer"` | Iframe tanpa `sandbox`, referer default (design.md §3.2) |
| Komponen memakai bentuk upstream (`teams.home.badge`, `timestamp`) | Pakai tipe domain dari mapper |
| `useEffect` + `useState` untuk fetch data | TanStack Query / Server Component |
| `useEffect` untuk menghitung nilai turunan | `const` biasa / `useMemo` bila mahal |
| `setInterval` manual untuk polling | `refetchInterval` TanStack Query |
| `any`, `as` untuk memaksa tipe data eksternal | Zod `parse` / `safeParse` |
| `dangerouslySetInnerHTML` | Render teks biasa |
| `new Date().toLocaleString()` tersebar di komponen | `lib/time.ts` |
| Hex warna / ukuran piksel acak di className | Token Tailwind |
| `console.log` tertinggal | `lib/log.ts` (no-op di klien produksi) |
| Default export komponen | Named export |
| Import relatif `../../lib/…` | Alias `@/lib/…` |
| Tes yang memanggil API asli | MSW + fixtures (testing-standards.md) |
| Menambah endpoint Premium tanpa flag | `lib/features.ts` |
