---
inclusion: always
---

# Alur Kerja Penerapan — BOLARAb

Platform: **GitHub** (repo publik `rab781/BOLARAb`, branch utama `master`) → **GitHub Actions** (CI) → **Vercel** (Hobby) + **Upstash Redis** (free). Lihat design.md §4.1 dan roadmap.md Fase 3.

---

## 1. Lingkungan

| Lingkungan | Pemicu | URL | Sumber data | Cache |
|---|---|---|---|---|
| **local** | `npm run dev` | `localhost:3000` | `SPORTSRC_MODE=fixtures` (default) atau `live` | memori |
| **ci** | setiap push / PR | — | `fixtures` | memori |
| **preview** | setiap PR (Vercel) | `bolarab-git-<branch>.vercel.app` | `fixtures` (default) | memori |
| **production** | merge ke `main` | domain produksi | `live` | Redis, prefix `prod:` |

**Alasan preview memakai fixtures:** semua lingkungan berbagi satu API key dan kuota 1.000/hari. Preview yang memanggil API asli akan memakan kuota produksi. Jika perlu menguji data asli di preview, set `SPORTSRC_MODE=live` hanya untuk branch itu, dengan `CACHE_DRIVER=redis` dan prefix `preview:` agar tetap memakai cache bersama.

---

## 2. Environment variables

Semua divalidasi di `lib/env.ts` saat start; nilai salah/hilang → build gagal dengan pesan jelas.

| Variabel | Wajib di | Contoh / nilai | Keterangan |
|---|---|---|---|
| `SPORTSRC_API_KEY` | production (dan preview jika `live`) | — | Rahasia. Server-only. |
| `SPORTSRC_MODE` | semua | `live` \| `fixtures` | Default `fixtures` kecuali di production. |
| `CACHE_DRIVER` | semua | `memory` \| `redis` | Production wajib `redis`. |
| `CACHE_PREFIX` | jika `redis` | `prod:` / `preview:` | Mencegah lingkungan saling menimpa cache. |
| `UPSTASH_REDIS_REST_URL` | jika `redis` | `https://….upstash.io` | |
| `UPSTASH_REDIS_REST_TOKEN` | jika `redis` | — | Rahasia. |
| `ADMIN_TOKEN` | production | 32 byte acak | Rahasia. Untuk `/api/quota`, `/admin/quota`. |
| `EMBED_HOSTS` | production | `embed.contoh.com,…` | Allowlist host iframe (security-policies.md §4). |
| `IMAGE_HOSTS` | production | `cdn.contoh.com` | Untuk `next.config` `images.remotePatterns` & CSP `img-src`. |
| `NEXT_PUBLIC_SITE_URL` | production | `https://…` | Satu-satunya env publik. |

Aturan:
- `.env.example` berisi semua nama variabel tanpa nilai rahasia — wajib diperbarui saat menambah variabel.
- Lokal: `.env.local` (tidak di-commit).
- Vercel: diatur di *Project Settings → Environment Variables*, dipisah per *Production* / *Preview* / *Development*. Rahasia **hanya** di scope yang membutuhkannya.
- Mengubah env di Vercel **tidak** berlaku sampai redeploy.

---

## 3. Build

```bash
npm ci
npm run lint        # eslint
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # next build
```

| Script `package.json` | Perintah |
|---|---|
| `dev` | `next dev` |
| `build` | `next build` |
| `start` | `next start` |
| `lint` | `next lint` |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` |
| `test:coverage` | `vitest run --coverage` |
| `test:e2e` | `playwright test` |
| `smoke` | `tsx scripts/smoke.ts` (memakai kuota asli — manual) |
| `check:bundle-secrets` | skrip yang gagal jika nama/nilai rahasia muncul di `.next/static` |

Versi Node dipatok di `.nvmrc` dan `package.json` `engines` (Node 24 LTS), sama dengan setelan Vercel.

---

## 4. CI/CD pipeline

### 4.1 GitHub Actions — `.github/workflows/ci.yml`

Berjalan di setiap push dan pull request.

```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    runs-on: ubuntu-latest
    env:
      SPORTSRC_MODE: fixtures
      CACHE_DRIVER: memory
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test:coverage        # gagal jika coverage < ambang (testing-standards.md §3)
      - run: npm run build
      - run: npm run check:bundle-secrets
      - run: npm audit --audit-level=high
      - uses: gitleaks/gitleaks-action@v2
        env: { GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }} }

  e2e:
    needs: verify
    runs-on: ubuntu-latest
    env:
      SPORTSRC_MODE: fixtures
      CACHE_DRIVER: memory
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium webkit
      - run: npm run build
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: playwright-report, path: playwright-report/ }
```

CI **tidak pernah** memegang `SPORTSRC_API_KEY`. Jika ada tes yang mencoba memanggil host asli, MSW (`onUnhandledFrame: "error"`) menggagalkannya.

### 4.2 Vercel (CD)

- Integrasi Git Vercel: setiap PR → **Preview Deployment**; merge ke `main` → **Production Deployment**.
- *Settings → Git → Ignored Build Step* tidak dipakai; sebagai gantinya aktifkan **branch protection** di GitHub:
  - `main` wajib lewat PR, wajib status `verify` dan `e2e` hijau.
  - Tidak boleh force-push ke `main`.
- Region fungsi: `sin1` (Singapura) — terdekat ke pengguna Indonesia.
- Route `/api/*` memakai runtime Node (bukan Edge) agar `crypto.timingSafeEqual` & logging konsisten.

### 4.3 Alur kerja harian

```
branch feat/xxx → commit (Conventional Commits) → push
  → CI (verify + e2e) → Vercel Preview (fixtures)
  → review PR (checklist security-policies.md §11)
  → squash merge ke main
  → Vercel Production → verifikasi pasca-deploy (§5)
```

---

## 5. Verifikasi pasca-deploy

Dalam 10 menit setelah production deploy:

1. `GET /api/matches?status=live` → 200, `meta.cachedAt` baru.
2. Buka satu laga live di HP → stream tampil.
3. `/admin/quota` → `remaining` wajar, tidak turun drastis dalam 10 menit.
4. Vercel *Logs*: tidak ada lonjakan 5xx.
5. Console browser: tidak ada pelanggaran CSP (`frame-src`/`img-src`).

Pada minggu pertama setelah perubahan TTL/cache, cek `/admin/quota` setiap hari (roadmap.md Fase 3).

---

## 6. Rollback

| Situasi | Tindakan | Waktu |
|---|---|---|
| Deploy baru rusak (5xx, stream tidak tampil, UI rusak) | Vercel *Deployments* → pilih deploy terakhir yang sehat → **Instant Rollback** (atau `vercel rollback <url>`) | < 1 menit |
| Kuota terkuras cepat setelah deploy | Rollback seperti di atas, lalu **flush cache bermasalah**: hapus kunci `prod:*` yang keliru di Upstash console (jangan flush semua jika tidak perlu — cache adalah pelindung kuota) | < 5 menit |
| Env salah (mis. key salah) | Perbaiki env di Vercel → *Redeploy* deploy yang sama (tanpa build ulang kode) | < 3 menit |
| API key bocor | Rotasi key (security-policies.md §1) → update env → redeploy | < 10 menit |
| SportSRC mengubah bentuk respons (Zod gagal → 502) | Cache lama tetap disajikan (`stale`). Perbaiki schema + fixture di branch, deploy normal. Rollback tidak membantu. | — |

Setelah rollback:
- Instant Rollback membuat Vercel **berhenti otomatis mempromosikan** deploy baru dari `main`. Setelah perbaikan di-merge, promosikan kembali secara manual (*Promote to Production*) atau aktifkan lagi auto-assign.
- Buat `git revert` untuk commit penyebab agar `main` kembali mencerminkan produksi — jangan biarkan `main` dan produksi berbeda lama.
- Catat insiden singkat di `docs/incidents/YYYY-MM-DD.md`: gejala, penyebab, perbaikan, pencegahan.

---

## 7. Panduan debug masalah integrasi

| Gejala | Cek pertama | Kemungkinan penyebab |
|---|---|---|
| Build Vercel gagal "Invalid environment variables" | Log build → pesan `lib/env.ts` | Env belum diset di scope Production/Preview |
| CI hijau, Vercel build gagal | Versi Node Vercel vs `.nvmrc` | Versi Node berbeda |
| Tes gagal `[MSW] Cannot bypass a request` | Handler di `tests/msw/handlers.ts` | Kode memanggil URL/`type` baru yang belum di-mock |
| `/api/*` 502 `UPSTREAM_ERROR` terus-menerus | Log: error Zod? status upstream? | Bentuk respons berubah → jalankan `npm run smoke` lokal |
| `/api/*` 503 `QUOTA_EXHAUSTED` | `/admin/quota`, `reset_in` | Kuota habis; cek apakah preview memakai `live` atau cache Redis tidak terpakai (`CACHE_DRIVER`) |
| Cache tidak bekerja di production (kuota cepat habis) | Log `cache hit/miss` | `CACHE_DRIVER=memory` di production (tiap instance serverless punya memori sendiri) |
| Stream iframe kosong / "refused to connect" | Console: pelanggaran CSP? | Host embed baru belum ada di `EMBED_HOSTS` |
| Stream iframe error dari penyedia | Atribut iframe | Ada `sandbox`, `referrerPolicy="no-referrer"`, atau `embedUrl` lewat `expiresAt` |
| Gambar badge tidak muncul | Console & `next.config` | Host CDN tidak ada di `IMAGE_HOSTS` |
| Jam laga bergeser 7 jam | `lib/time.ts` | Waktu diformat di server (UTC) tanpa zona `Asia/Jakarta` |

---

## 8. Biaya & batas gratis

| Layanan | Paket | Batas yang perlu diawasi |
|---|---|---|
| SportSRC | Free | 1.000 req/hari |
| Vercel | Hobby | Hanya non-komersial; batas eksekusi fungsi & bandwidth bulanan |
| Upstash Redis | Free | Batas perintah harian & ukuran data — cukup untuk cache ini |
| GitHub Actions | Free (repo private) | Menit CI bulanan — gunakan `concurrency` & cache npm |

Catatan: Vercel Hobby dan SportSRC Free sama-sama **non-komersial**, sejalan dengan design.md §1.
