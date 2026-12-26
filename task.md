# BOLARAb — Task List

Rujukan: [design.md](design.md) · [roadmap.md](roadmap.md) · standar di `.kiro/steering/` ([API](.kiro/steering/api-standards.md), [tes](.kiro/steering/testing-standards.md), [konvensi](.kiro/steering/code-conventions.md), [keamanan](.kiro/steering/security-policies.md), [deploy](.kiro/steering/deployment-workflow.md))

Definisi selesai umum: task yang menyentuh `lib/`, `app/api/`, atau `components/` disertai tes dan `npm run lint && npm run typecheck && npm test` hijau.

Format: `- [ ]` belum · `- [x]` selesai. Setiap task punya kriteria selesai (✔).

---

## Fase 0 — Persiapan & validasi API

> Alat sudah siap: isi `SPORTSRC_API_KEY` di `.env.local`, lalu `npm run smoke -- --save` mengerjakan T0.2–T0.4, T0.6–T0.7 dan membuat `sandbox/test-embed.html` untuk T0.5 (buka lewat `npx serve sandbox`). Hasilnya dicetak sebagai baris tabel "Catatan temuan".

- [x] **T0.1** Daftar di https://my.sportsrc.org, ambil API key Free.
  ✔ Key tersimpan aman (password manager), tidak di-commit.
- [x] **T0.2** Panggil `?type=account` → catat `plan`, `limit_daily`, `reset_time`.
  ✔ Hasil `plan: FREE`, `limit_daily: 1000`, `reset_time: 00:00 UTC`.
- [x] **T0.3** Panggil `?type=matches&sport=football&status=inprogress` dan `status=notstarted`; simpan ke `fixtures/matches-*.json`.
  ✔ Ada ≥ 1 liga tidak terkunci dengan `has_stream: true`.
- [x] **T0.4** Panggil `?type=detail&id=<id>` untuk satu laga; simpan ke `fixtures/detail.json`.
  ✔ `sources[]` berisi `embedUrl` dan `expiresAt`.
- [x] **T0.5** Buat `sandbox/test-embed.html` berisi `<iframe src="embedUrl" allow="fullscreen" allowfullscreen>` (tanpa `sandbox`), buka lewat server lokal (`npx serve`).
  ✔ Diuji 19 Des 2026 lewat aplikasi (mode live, `localhost`): stream jalan di Chrome dan Edge. Di panel browser bawaan aplikasi Claude tetap "Stream unavailable", meski server penyedia menyetujui channel.
  ✔ Stream tampil dan bisa diputar.
- [x] **T0.6** Uji panggilan `fetch` langsung dari browser (cek CORS) dan catat header `X-RateLimit-*`.
  ✔ Hasil dicatat di bagian "Catatan temuan" di bawah.
- [x] **T0.7** Catat domain CDN gambar `badge`/`logo` (untuk `next.config` & CSP).

---

## Fase 1 — Fondasi

### Setup
- [x] **T1.1** `git init`, buat `.gitignore` (termasuk `.env*`).
- [x] **T1.2** `npx create-next-app@latest` (TypeScript, App Router, Tailwind, ESLint, **tanpa** `src/`). Buat folder sesuai code-conventions.md §1.
- [x] **T1.3** Prettier, `simple-import-sort`, `react/no-danger: error`, TS `strict` + `noUncheckedIndexedAccess`, alias `@/`, `.nvmrc` (Node 24), script `typecheck`.
- [x] **T1.4** Pasang dependensi: `zod`, `@tanstack/react-query`, `date-fns`, `date-fns-tz`, `lru-cache`, `server-only`, `clsx`, `tailwind-merge`.
- [x] **T1.4a** `lib/env.ts` (validasi Zod) + `.env.example` berisi semua variabel di deployment-workflow.md §2.
  ✔ Env hilang/salah → aplikasi gagal start dengan pesan jelas.
- [x] **T1.4b** Setup tes: Vitest + jsdom + Testing Library + MSW (`tests/setup.ts`, `tests/msw/*`, `onUnhandledFrame: "error"`), ambang coverage sesuai testing-standards.md §3.
- [x] **T1.4c** Salin fixture dari Fase 0 ke `fixtures/` (dikurasi dari `fixtures/real/`, lihat `fixtures/README.md`) (ganti `embedUrl` asli dengan `https://embed.test/…`); buat `tests/factories/match.ts`.

### Klien API
- [x] **T1.5** `lib/sportsrc/schemas.ts`: Zod schema `Match`, `League`, `MatchesResponse`, `DetailResponse`, `Source`, `AccountResponse` (field yang tidak pasti → `.optional()`/`.nullable()`).
  ✔ Fixture dari Fase 0 lolos `parse` di unit test.
- [x] **T1.6** `lib/sportsrc/client.ts`: fungsi `getMatches({status,date})`, `getDetail(id)`, `getAccount()`; header `X-API-KEY`; timeout 8 dtk; baca header `X-RateLimit-Remaining`.
- [x] **T1.7** Pemetaan error: 403 → `PremiumOnlyError`, 404 → `NotFoundError`, timeout → `UpstreamTimeoutError`, lainnya → `UpstreamError`.
- [x] **T1.7a** `lib/sportsrc/mappers.ts` + `lib/types.ts`: upstream → tipe domain (waktu ISO UTC, `sources` selalu array, validasi URL `https:` & warna hex) sesuai api-standards.md §3 dan security-policies.md §4.
- [x] **T1.7b** `lib/sportsrc/fixtures-client.ts`: sumber data dari `fixtures/` saat `SPORTSRC_MODE=fixtures`.
- [x] **T1.7c** `lib/http/respond.ts`: `ok()`, `fail()`, `errorToResponse()` (tabel kode error api-standards.md §4).

### Cache & kuota
- [x] **T1.8** `lib/cache.ts`: interface `get/set/del` + adapter memori (LRU). Siapkan agar adapter Redis bisa ditambah tanpa ubah pemanggil.
- [x] **T1.9** Helper `cached(key, ttl, fetcher)` dengan **single-flight** dan **stale-while-revalidate**.
  ✔ Unit test: 20 panggilan bersamaan → fetcher dipanggil 1×.
- [x] **T1.10** `lib/quota.ts`: simpan `remaining` terakhir; fungsi `ttlMultiplier()` (1× normal, 2× jika sisa < 100, ∞ jika 0).

### Route proxy
- [x] **T1.11** `app/api/matches/route.ts`: map `live|upcoming|finished` → `inprogress|notstarted|finished`, TTL 5/30/60 menit, validasi `date` (rentang −7…+7 hari).
- [x] **T1.12** `app/api/match/[id]/route.ts`: TTL = `expiresAt − now − 60 dtk` (min 30 dtk).
- [x] **T1.13** `app/api/quota/route.ts` (proteksi `ADMIN_TOKEN`, perbandingan `timingSafeEqual`).
- [x] **T1.14** Header `Cache-Control: public, s-maxage=…, stale-while-revalidate=…` di semua route.
  ✔ Dua request berurutan ke `/api/matches?status=live` → log hanya 1 panggilan upstream.

### Desain dasar
- [x] **T1.15** Token warna, font (Inter), radius di `app/globals.css` (`@theme`, Tailwind v4) sesuai design.md §7.
- [x] **T1.16** `lib/time.ts`: `formatKickoff(ts)` (WIB/zona browser), `countdown(ts)`.

---

## Fase 2 — MVP

### Layout
- [x] **T2.1** `app/layout.tsx`: header, `QueryClientProvider`, latar gelap.
- [x] **T2.2** Nav bawah mobile (Live, Jadwal, Hasil, Favorit) + header desktop.

### Komponen daftar
- [x] **T2.3** `LiveBadge` (titik merah berdenyut + menit/`status_detail`).
- [x] **T2.4** `TeamBadge` dengan fallback lingkaran berisi `code`.
- [x] **T2.5** `MatchCard`: 3 varian (live / belum mulai / selesai), angka `tabular-nums`, target sentuh ≥ 44 px.
- [x] **T2.6** `LeagueGroup`: header logo + nama + negara, daftar `MatchCard`.
- [x] **T2.7** `Skeleton`, `EmptyState`, `ErrorState` (dengan tombol coba lagi).

### Beranda
- [x] **T2.8** `app/page.tsx`: seksi Live (poll 60 dtk ke proxy) + Hari ini.
- [x] **T2.9** Urutan kompetisi: favorit → UCL → 5 liga top → lainnya.
- [x] **T2.10** Sembunyikan liga `locked` + toggle "Tampilkan laga tidak tersedia".
- [x] **T2.11** Empty state live: tampilkan laga berikutnya + jamnya.
  ✔ Beranda tampil benar di 375 px dan 1280 px.

### Halaman tonton
- [x] **T2.12** `app/match/[id]/page.tsx`: header skor (tim, skor, menit, liga, ronde).
- [x] **T2.13** `StreamPlayer`: iframe 16:9, `allow="fullscreen"`, `allowFullScreen`, **tanpa** `sandbox`, tanpa `referrerpolicy="no-referrer"`; state loading.
- [x] **T2.14** Ambil `/api/match/[id]` saat tombol tonton ditekan; jika `embedUrl` sudah > 4 menit, ambil ulang sebelum dipasang.
- [x] **T2.15** `SourcePicker`: chip per sumber (`streamNo`, HD, bahasa); default sumber HD pertama.
- [x] **T2.16** Tombol "Stream bermasalah? Coba sumber lain" (pindah ke sumber berikutnya).
- [x] **T2.17** State "belum ada stream": countdown + auto-refresh tiap 2 menit mulai 15 menit sebelum kick-off.
- [x] **T2.18** Info laga: venue, kota, wasit, pelatih (sembunyikan field kosong).
- [x] **T2.19** Skor header di-poll dari `/api/matches?status=live` (bukan `detail`).
- [x] **T2.20** Teks kecil: "Iklan di dalam player berasal dari penyedia stream."
  ✔ Dari HP: beranda → laga live → stream jalan → ganti sumber berhasil.

### Uji MVP
- [x] **T2.20a** Playwright: `tests/e2e/home.spec.ts` & `watch.spec.ts` dengan `SPORTSRC_MODE=fixtures` (testing-standards.md §6).
- [ ] **T2.21** Jalankan lokal (`SPORTSRC_MODE=live`) satu hari pertandingan penuh, catat total panggilan upstream.
  ✔ < 1.000 dan masih ada cadangan ≥ 20%.

---

## Fase 3 — Deploy & stabilisasi

- [x] **T3.1** Buat repo GitHub (publik: rab781/BOLARAb), push.
- [x] **T3.1a** `.github/workflows/ci.yml` (job `verify` + `e2e`, gitleaks, `npm audit`, `check:bundle-secrets`) sesuai deployment-workflow.md §4.1.
- [x] **T3.1b** Branch protection `main`: wajib PR + `verify` & `e2e` hijau. Aktifkan Dependabot.
  ✔ 19 Des 2026: branch `master` dilindungi (wajib PR, `verify` & `e2e` hijau dan up to date, riwayat lurus, tanpa force-push, berlaku juga untuk admin). Dependabot aktif.
- [x] **T3.2** Hubungkan Vercel (region `sin1`); set env per scope: Production (`SPORTSRC_MODE=live`, key, `ADMIN_TOKEN`, `EMBED_HOSTS`, `IMAGE_HOSTS`, …), Preview (`SPORTSRC_MODE=fixtures`).
  ✔ 19 Des 2026: live di https://bola.rab.my.id (CNAME di Cloudflare, DNS only) dan https://bolarab.vercel.app, region `sin1`.
- [x] **T3.3** Buat database Upstash Redis (free), tambah adapter Redis di `lib/cache.ts`, set env `CACHE_DRIVER=redis`, `CACHE_PREFIX=prod:`, `UPSTASH_REDIS_REST_URL/TOKEN`.
  ✔ 19 Des 2026: database Upstash `bolarab`; cache, kuota bersama, dan rate limit terverifikasi di Redis dengan prefix `prod:` (lokal `dev:`).
- [x] **T3.4** Simpan penghitung kuota di Redis (bukan memori) agar konsisten antar instance.
- [x] **T3.5** Banner "Kuota data hari ini habis, data mungkin tertunda" saat `remaining = 0`.
- [x] **T3.6** Rate-limit 60 req/menit per IP di `/api/*` via Upstash Ratelimit; tolak `Sec-Fetch-Site: cross-site`; negative-cache 404 detail 10 menit (security-policies.md §7).
- [x] **T3.7** CSP + header keamanan (security-policies.md §5): mulai `Report-Only` 1 minggu, lalu tegakkan.
  Catatan: tanpa nonce (nonce mematikan PPR); mulai Report-Only, tegakkan dengan `CSP_MODE=enforce`.
- [x] **T3.8** Halaman `/admin/quota`: pemakaian hari ini, sisa, reset (07:00 WIB).
- [x] **T3.9** Polling adaptif: hentikan poll live jika tidak ada laga `inprogress` dan kick-off terdekat > 30 menit.
  Catatan: poll turun ke 15 menit (bukan berhenti total) sebagai jaring pengaman.
- [ ] **T3.10** Pantau 7 hari, sesuaikan TTL.
  ✔ 7 hari tanpa kuota habis.

---

## Fase 4 — Kenyamanan

- [x] **T4.1** `DateStrip` (kemarin, hari ini, +5 hari / −7 hari).
  Catatan: Jadwal = hari ini s.d. +5, Hasil = −7 s.d. hari ini (tanpa "Kemarin" di Jadwal karena laga kemarin tidak mungkin belum mulai). Tanggal di URL `?tanggal=YYYY-MM-DD`; hari ini tanpa parameter.
- [x] **T4.2** `app/jadwal/page.tsx` (status `upcoming` + tanggal).
- [x] **T4.3** `app/hasil/page.tsx` (status `finished` + tanggal).
- [x] **T4.4** Chip filter kompetisi; `app/liga/[slug]/page.tsx`.
  - Filter di Jadwal/Hasil tersimpan di URL (`?liga=`), ikut saat ganti tanggal. Nama liga di daftar membuka `/liga/[slug]` (live, sisa jadwal, dan hasil hari ini).
- [x] **T4.5** Favorit tim & kompetisi (hook `useFavorites` + localStorage); halaman Favorit.
  - Kompetisi: bintang di daftar laga dan halaman liga. Tim: bintang di halaman laga, atau pencarian di `/favorit` (hanya tim yang bermain hari ini, karena SportSRC tidak punya daftar tim).
  - Tim dikenali dari namanya karena SportSRC tidak memberi id tim. Tersimpan per browser.
- [x] **T4.6** Ingat sumber stream terakhir per pengguna.
  - Disimpan di `localStorage` sebagai nama penyedia (`provider`), bukan nomor stream, karena nomornya berbeda di tiap laga.
- [x] **T4.7** Desktop: mode teater + panel laga live lain di samping player.
  - Mulai 1024 px: player 2/3, "Laga live lain" 1/3. Di layar lebih kecil panel turun ke bawah info laga. Hanya laga yang bisa ditonton.
  - Mode teater tersimpan per browser. Berganti mode hanya mengubah CSS, sehingga stream tidak memuat ulang.

---

## Fase 5 — Polish

- [x] **T5.1** PWA: `manifest.webmanifest`, ikon 192/512, theme color.
  - Ikon dibuat dari `app/icon.svg` dengan `npm run icons`. Tanpa service worker: data dan stream live tidak berguna saat offline.
- [x] **T5.2** Toggle tema terang/gelap.
  - Bawaan gelap, tidak mengikuti tema perangkat; pilihan terang diingat per browser. `public/theme.js` memasangnya sebelum halaman digambar.
- [ ] **T5.3** Lighthouse: performa & aksesibilitas ≥ 90 (kontras, label tombol ikon, fokus keyboard).
  - Selesai: aksesibilitas 100 dan best practices 100 di semua halaman yang diukur; performa Beranda 87–97 (Lighthouse HP, build lokal).
  - Belum: performa Jadwal, Hasil, Favorit, dan halaman tonton masih 68–85. LCP ±3,6 dtk karena isinya baru digambar di browser; perlu dirender di server.
  - Logo lewat `next/image` (dua ukuran, hanya host di `IMAGE_HOSTS` saat build). Data laga di-preload lewat header `Link` (`lib/preload-headers.ts`).
- [ ] **T5.4** Halaman "Tentang": sumber data, batasan paket Free, disclaimer.
- [ ] **T5.5** (Opsional) Notifikasi kick-off laga favorit.

---

## Backlog (butuh paket berbayar)

- [ ] Klasemen (`standing`)
- [ ] Lineup & formasi (`lineups`)
- [ ] Statistik live (`stats`) & kejadian gol/kartu (`incidents`)
- [ ] H2H, form tim, 5 laga terakhir
- [ ] Jadwal lengkap semua laga (`scores`)
- [ ] Semua liga (termasuk Liga 1 Indonesia jika tersedia)

---

## Catatan temuan (Fase 0, 9 Des 2026)

| Item | Hasil |
|---|---|
| Akun | `plan: FREE`, `limit_daily: 1000`, reset 00:00 UTC (07:00 WIB). `account` tidak memakan kuota dan tidak mengirim header rate limit. |
| Header rate limit | `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-Plan` ada di `matches` & `detail` |
| CORS dari browser | `Access-Control-Allow-Origin: *` — bisa dipanggil langsung dari browser, **tetap lewat proxy** agar key tidak bocor |
| Host `embedUrl` | `football77.org` → isi `EMBED_HOSTS` |
| Domain CDN badge/logo | `img.sportsrc.org` → isi `IMAGE_HOSTS` |
| Rata-rata jumlah sumber per laga | 3 (laga UCL; semua `hd: true`, `language: "Unknown"`) |
| Sumber sebelum kick-off | Ada — laga `notstarted` ±4 jam sebelum kick-off sudah punya 3 sumber |
| Bentuk respons `detail` | **Beda dari dokumentasi**: data laga di `data.match_info`, venue/wasit/pelatih di `data.info`. Schema menerima keduanya. |
| Satuan `timestamp` | **Milidetik** (docs menyiratkan detik). `expiresAt` tetap detik. |
| Format `id` laga | Slug buram, sampai ±68 karakter (validasi dinaikkan ke 128) |
| `matches` tanpa `date` | `notstarted` mengembalikan ±36 jam ke depan (126 laga, 36 liga, 32 terkunci); `filters.date = "upcoming"` |
| Tanggal `date` | UTC (docs) → satu hari WIB = 2 tanggal UTC; sudah ditangani di `/api/matches` |
| Liga terkunci | Banyak, termasuk Liga 1 Indonesia. Liga terkunci tetap `has_stream: true` → pakai `league.locked`, bukan `has_stream` |
| Kompetisi Free yang terlihat | UCL, UEL, La Liga, Championship (pada hari uji) |
| Uji embed di browser (T0.5) | Jalan di Chrome/Edge dari `localhost`; klik pertama membuka tab iklan, klik kedua memutar. Tidak jalan di panel browser aplikasi Claude. |
