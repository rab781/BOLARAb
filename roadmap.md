# BOLARAb — Roadmap

Rujukan teknis: [design.md](design.md) · Rincian pekerjaan: [task.md](task.md) · Standar penulisan kode, tes, keamanan, dan deploy: `.kiro/steering/`

Estimasi untuk 1 developer paruh waktu (±10–15 jam/minggu).

---

## Fase 0 — Persiapan & validasi API (± 2–3 hari)
**Tujuan:** memastikan paket Free benar-benar bisa memutar stream sebelum membangun apa pun.

- Daftar di my.sportsrc.org, ambil API key Free.
- Coba `matches` dan `detail` dengan curl/Postman; simpan contoh respons asli sebagai fixture.
- Uji `embedUrl` di file HTML lokal (iframe tanpa sandbox) → stream benar-benar jalan.
- Cek CORS, header `X-RateLimit-*`, dan URL CDN gambar badge.

**Selesai bila:** satu stream liga Free bisa ditonton dari iframe di halaman lokal, dan fixture JSON tersimpan.

---

## Fase 1 — Fondasi (± 1 minggu)
**Tujuan:** proyek berjalan, data mengalir lewat proxy yang aman dan hemat kuota.

- Setup Next.js + TypeScript + Tailwind + ESLint/Prettier, git repo.
- Validasi env, setup Vitest + MSW + fixtures, mode `SPORTSRC_MODE=fixtures` (pengembangan tanpa memakai kuota).
- Klien SportSRC (`lib/sportsrc`) + schema Zod + mapper + tipe domain.
- Lapisan cache (memori) + single-flight + pelacak kuota.
- Route `/api/matches`, `/api/match/[id]`, `/api/quota`.
- Token desain (warna, font, spasi) di Tailwind config.

**Selesai bila:** `/api/matches?status=live` mengembalikan data ter-cache dan request kedua tidak memanggil SportSRC.

---

## Fase 2 — MVP: daftar laga + menonton (± 1,5–2 minggu) ⭐
**Tujuan:** aplikasi bisa dipakai sendiri setiap hari.

- Layout + navigasi (nav bawah mobile, header desktop).
- Beranda: strip Live + laga hari ini per kompetisi.
- `MatchCard`, `LeagueGroup`, `LiveBadge`, skeleton/empty/error state.
- Halaman tonton: header skor, `StreamPlayer` (iframe), `SourcePicker`, info laga.
- Penanganan `expiresAt` (ambil detail saat tekan tonton, refresh otomatis).
- Polling skor live dari cache.

**Selesai bila:** dari HP, buka beranda → pilih laga live → stream jalan → bisa ganti sumber. Pemakaian kuota satu hari penuh < 1.000.

---

## Fase 3 — Deploy & stabilisasi (± 3–5 hari)
- CI GitHub Actions (lint, typecheck, tes, build, E2E, pemindaian rahasia) + branch protection.
- Deploy ke Vercel (Preview = fixtures, Production = live), env per lingkungan.
- Pindah cache ke Upstash Redis (bertahan antar instance serverless).
- Rem kuota (TTL adaptif, banner kuota habis).
- Rate-limit per IP di `/api/*`, CSP.
- Halaman `/admin/quota` sederhana (dilindungi password env).
- Pantau 3–7 hari pemakaian kuota nyata, sesuaikan TTL.

**Selesai bila:** situs online seminggu tanpa kuota habis dan tanpa error fatal.

---

## Fase 4 — Kenyamanan (± 1–2 minggu)
- Halaman Jadwal & Hasil dengan `DateStrip`.
- Filter per kompetisi + halaman `/liga/[slug]`.
- Favorit tim/kompetisi (localStorage), diurutkan ke atas.
- Countdown + auto-refresh sebelum kick-off di halaman tonton.
- Mode teater desktop, daftar live di samping player.
- Ingat sumber stream terakhir.

---

## Fase 5 — Polish (± 1 minggu)
- PWA: manifest, ikon, bisa "Add to Home Screen".
- Mode terang/gelap.
- Audit Lighthouse (performa, aksesibilitas ≥ 90).
- Halaman "Tentang" (sumber data, batasan, disclaimer).
- Notifikasi kick-off laga favorit (Web Push / notifikasi lokal) — opsional.

---

## Fase 6 — Opsional / jika upgrade paket
Hanya jika suatu saat berlangganan (Starter $9,99/bln ke atas; komersial mulai Pro $14,99/bln):
- Semua liga (termasuk liga yang sekarang `locked`).
- Klasemen (`standing`), lineup, statistik, kejadian (gol/kartu), H2H, form tim.
- `scores` untuk jadwal lengkap semua laga (tidak hanya yang punya stream).

Karena desain sudah memakai lapisan `lib/sportsrc` + feature flag per endpoint, fitur ini tinggal dinyalakan.

---

## Linimasa ringkas

| Minggu | Fase | Hasil |
|---|---|---|
| 1 | 0 + 1 | API tervalidasi, proxy + cache jalan |
| 2–3 | 2 | **MVP** bisa nonton |
| 4 | 3 | Online di Vercel, stabil |
| 5–6 | 4 | Jadwal, hasil, favorit |
| 7 | 5 | PWA & polish |
