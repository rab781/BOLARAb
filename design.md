# BOLARAb — Design Document

Web player untuk menonton streaming sepak bola, memakai API **SportSRC** (https://sportsrc.org) paket **Free**.

> Status: draft v0.2 · 9 Des 2026

**Dokumen terkait**
- Rencana: [roadmap.md](roadmap.md) · [task.md](task.md)
- Standar (steering Kiro, `.kiro/steering/`): [api-standards.md](.kiro/steering/api-standards.md) · [testing-standards.md](.kiro/steering/testing-standards.md) · [code-conventions.md](.kiro/steering/code-conventions.md) · [security-policies.md](.kiro/steering/security-policies.md) · [deployment-workflow.md](.kiro/steering/deployment-workflow.md)

Pembagian peran: dokumen ini menentukan **apa** yang dibangun dan **mengapa**; dokumen standar menentukan **bagaimana** menulisnya. Jika bertentangan soal fitur/perilaku, design.md yang berlaku; soal cara menulis kode, dokumen standar yang berlaku.

---

## 1. Ringkasan & kelayakan

**Bisa dikembangkan dengan paket Free**, dengan batasan berikut yang menentukan seluruh desain:

| Batasan Free | Dampak ke desain |
|---|---|
| Hanya sepak bola (`sport=football`) | Aplikasi khusus bola. Tidak ada menu olahraga lain. |
| Hanya 20 kompetisi yang bisa diputar; liga lain dikirim dengan `locked: true` tanpa link | Tampilkan pertandingan terkunci sebagai "tidak tersedia", atau sembunyikan (bisa diatur). |
| Endpoint hanya `matches`, `detail`, `sports`, `account` | Tidak ada klasemen, lineup, statistik, H2H, skor semua laga. Halaman pertandingan cukup: info laga, skor, venue, wasit, pelatih, player. |
| 1.000 request/hari, reset 00:00 UTC (07:00 WIB) | **Wajib** ada server proxy + cache bersama. Browser pengguna tidak boleh memanggil API langsung. |
| Stream berupa **iframe** (`embedUrl`), bukan m3u8 | Tidak bisa pakai player sendiri (hls.js / video.js). "Player" = bingkai iframe + UI di sekelilingnya. |
| Iklan dari sumber stream ada di semua paket | Tidak boleh dihapus. Iframe juga **tidak boleh** diberi `sandbox`. |
| `matches` hanya berisi laga yang punya stream | Jadwal bukan daftar lengkap semua laga liga, hanya yang bisa ditonton. |
| Penggunaan komersial baru mulai paket Pro | Versi Free untuk pemakaian pribadi/non-komersial (tanpa iklan sendiri, tanpa monetisasi). |

**Catatan risiko hukum.** SportSRC menyebut dirinya agregator dan tidak bertanggung jawab atas legalitas stream. Hak siar liga (Premier League, Liga Champions, dll.) di Indonesia dipegang pemegang lisensi resmi, jadi stream pihak ketiga semacam ini kemungkinan besar tidak berlisensi. Risiko (pemblokiran domain, takedown, klaim hak cipta) ada di pihak yang menayangkan. Saran: jadikan proyek pribadi/belajar, jangan dipromosikan publik atau dimonetisasi.

---

## 2. Tujuan & non-tujuan

**Tujuan**
- Lihat laga yang sedang live, akan datang, dan selesai (yang punya stream).
- Klik satu laga → langsung menonton, dengan pilihan beberapa sumber stream (HD / bahasa).
- Cepat dan ringan di HP (mayoritas penonton bola menonton di HP).
- Tetap di bawah 1.000 request/hari berapa pun jumlah penontonnya.

**Non-tujuan (versi Free)**
- Statistik, lineup, klasemen, odds, prediksi (endpoint Premium).
- Olahraga selain sepak bola.
- Player HLS sendiri, hapus iklan, DVR/replay.
- Akun pengguna / login (tidak perlu untuk MVP).

---

## 3. API SportSRC yang dipakai

Base URL: `https://api.sportsrc.org/v3/` · Auth: header `X-API-KEY: <key>` · Semua `GET`.

> **Temuan Fase 0 (respons asli, 9 Des 2026) — berbeda dari dokumentasi:**
> - `detail` bertingkat: data laga di `data.match_info`, venue/wasit/pelatih di `data.info` (docs: datar). Schema menerima keduanya.
> - `timestamp` dalam **milidetik**; `expiresAt` dalam detik.
> - `id` laga = slug buram sampai ±68 karakter; teruskan apa adanya.
> - Parameter `date` = tanggal **UTC**. Laga Eropa 02:00–03:00 WIB jatuh di tanggal UTC sebelumnya.
> - Liga terkunci tetap `has_stream: true`; yang menentukan bisa diputar adalah `league.locked`.
> - Sumber stream sudah tersedia beberapa jam sebelum kick-off.
> - Rincian lengkap: task.md "Catatan temuan".

### 3.1 `?type=matches`
Parameter: `sport=football`, `status` (`inprogress` | `notstarted` | `finished`), `date=YYYY-MM-DD`.

```jsonc
{
  "success": true,
  "filters": { "sport", "status", "date" },
  "total_leagues": 0, "total_matches": 0,
  "locked_leagues": 0, "locked_matches": 0,
  "data": [{
    "league": { "name", "country", "flag", "logo", "has_standings", "has_odds", "locked" },
    "matches": [{
      "id", "title", "timestamp", "status", "status_detail", "round",
      "has_stream", "has_stats", "has_highlights",
      "teams": { "home": { "name", "code", "color", "badge" }, "away": { ... } },
      "score": { "current": { "home", "away" }, "period_1", "period_2", "normal_time", "display" }
    }]
  }]
}
```

### 3.2 `?type=detail&id={match_id}`
Info laga lengkap + `league`, `venue`, `referee`, `managers`, dan **`sources[]`**:

```jsonc
"sources": [{ "id", "streamNo", "embedUrl", "expiresAt", "source", "hd", "language" }]
```

Aturan `embedUrl` (penting):
- `expiresAt` (Unix detik) = batas waktu **membuka** link, kira-kira 5 menit. Setelah iframe dimuat, stream jalan ±3 jam.
- Tiket terikat ke laga + sumber + waktu, **bukan** ke penonton → satu hasil `detail` boleh dipakai bersama semua penonton selama belum lewat `expiresAt`.
- Iframe **wajib**: tanpa atribut `sandbox`, mengirim `Referer` (jangan `referrerpolicy="no-referrer"`), `allow="fullscreen"`. Tidak ada whitelist domain.

### 3.3 `?type=account`
`{ license_status, plan, limit_daily, usage_today, remaining, reset_time, reset_in }` — tidak memakan kuota. Dipakai untuk monitoring.

### 3.4 Status laga
`notstarted`, `inprogress`, `suspended`, `interrupted`, `finished`, `postponed`, `canceled`.

### 3.5 Error
- `403` → endpoint/olahraga Premium dengan key Free.
- `404` → laga tidak punya stream / bukan sepak bola.
- `locked` tidak menghasilkan error, hanya tanpa link putar.

### 3.6 20 kompetisi yang bisa diputar (Free)
Premier League, Championship, La Liga, Serie A, Bundesliga, Ligue 1, Liga Champions UEFA, Liga Europa UEFA, Copa Libertadores, AFC Champions League Elite, CAF Champions League, CONCACAF Champions League, OFC Champions League, Piala Dunia, Euro, Copa América, Piala Afrika, Piala Asia, Gold Cup, OFC Nations Cup.
(Kualifikasi, kelompok umur, dan versi putri = Premium.) **Liga 1 Indonesia tidak termasuk.**

---

## 4. Arsitektur

```
 Browser (HP/desktop)
   │  fetch /api/*   (tanpa API key)
   ▼
 Next.js server (Route Handlers)  ──►  Cache (memori / Upstash Redis / Vercel KV)
   │  X-API-KEY dari env
   ▼
 api.sportsrc.org/v3
```

Kenapa wajib proxy:
1. **API key tersembunyi** — key di browser bisa dicuri dan kuota 1.000/hari habis oleh orang lain.
2. **Kuota dibagi** — 100 penonton memakai satu hasil cache, bukan 100 request.
3. **CORS** tidak terdokumentasi; dengan proxy hal ini tidak jadi masalah.

### 4.1 Stack
| Lapisan | Pilihan | Alasan |
|---|---|---|
| Framework | **Next.js 16 (App Router) + TypeScript** | SSR + route handler (proxy) dalam satu proyek. |
| Styling | **Tailwind CSS v4** (token di `app/globals.css` `@theme`) | Cepat, mobile-first, dark mode mudah. |
| Data di klien | **TanStack Query** (atau SWR) | Polling skor live, dedup request. |
| Validasi | **Zod** | Respons API pihak ketiga bisa berubah; gagal dengan jelas. |
| Cache server | In-memory LRU (dev) → **Upstash Redis** (prod, gratis) | Cache harus bertahan antar instance serverless. |
| Deploy | **Vercel** (Hobby), region `sin1` | Gratis, cocok untuk Next.js. |
| CI | **GitHub Actions** | Lint, typecheck, tes, build sebelum merge. |
| Tes | **Vitest** + Testing Library + **MSW** + **Playwright** | Tes tanpa memakai kuota API (lihat testing-standards.md). |
| Waktu | `Intl` di browser, `date-fns` + `date-fns-tz` di server | Konversi UTC → WIB/zona pengguna tanpa menambah bundle browser. |

### 4.2 Endpoint internal (proxy)
| Route internal | Memanggil | TTL cache |
|---|---|---|
| `GET /api/matches?status=live` | `matches&status=inprogress` (tanpa `date`) | **5 menit** |
| `GET /api/matches?status=upcoming&date=` | `matches&status=notstarted&date=` × 2 tanggal UTC yang beririsan dengan hari WIB, lalu disaring per jam kick-off; cache per tanggal UTC | 30 menit |
| `GET /api/matches?status=finished&date=` | sama, `status=finished` | 60 menit |
| `GET /api/match/[id]` | `detail&id=` | sampai `expiresAt − 60 dtk` (±4 menit) |
| `GET /api/quota` (admin) | `account` | 5 menit, tidak memakan kuota |

Detail tambahan:
- **Stale-while-revalidate**: kalau cache basi, kirim data lama dulu, perbarui di latar.
- **Single-flight**: jika 50 permintaan datang bersamaan saat cache kosong, hanya satu yang ke SportSRC.
- **Rem kuota**: proxy mencatat pemakaian (header `X-RateLimit-Remaining`). Jika sisa < 100, TTL dinaikkan 2× dan polling klien diperlambat. Jika habis, sajikan cache terakhir + banner "data mungkin tertunda".
- Saat iframe dibuka, klien selalu meminta `/api/match/[id]` dulu — jangan pakai `embedUrl` yang sudah tersimpan di halaman lebih dari ~4 menit.

### 4.3 Estimasi kuota harian
| Pemakaian | Hitungan | Request/hari |
|---|---|---|
| Daftar live | 288× (tiap 5 menit, 24 jam) — bisa dikurangi saat tidak ada laga | ≤ 288 |
| Jadwal hari ini + besok (WIB) | 3 tanggal UTC × 48 (tanggal UTC dipakai bersama hari WIB yang bersebelahan) | 144 |
| Hasil kemarin + hari ini (WIB) | 3 tanggal UTC × 24 | 72 |
| Detail/stream | ±10 laga ditonton × 2 jam × refresh tiap 4 menit (hanya saat ada penonton) | ≤ 300 |
| **Total** | | **≈ 800** (sisa ±200 sebagai cadangan) |

Optimasi: daftar live tidak perlu di-poll jika tidak ada laga `inprogress` dan laga terdekat masih > 30 menit lagi (lihat jadwal di cache).

---

## 5. Struktur folder

Struktur lengkap dan aturan ketergantungan antar folder ada di [code-conventions.md](.kiro/steering/code-conventions.md) §1 — itu acuan tunggal. Ringkasnya:

```
bolarab/                 # tanpa src/
├─ app/                  # halaman (/, /jadwal, /hasil, /favorit, /liga/[slug], /match/[id], /admin/quota) + /api/*
├─ components/           # ui/, match/, player/, layout/, states/
├─ hooks/                # useMatches, useMatchDetail, useFavorites
├─ lib/                  # sportsrc/ (client, schemas, mappers), cache, quota, env, time, …
├─ fixtures/             # respons asli SportSRC untuk tes & mode fixtures
├─ tests/                # setup, MSW, factories, e2e
└─ scripts/smoke.ts
```

---

## 6. Halaman & UX

### 6.1 Navigasi
- **Mobile**: nav bawah 4 tab — *Live*, *Jadwal*, *Hasil*, *Favorit*.
- **Desktop**: header atas + sidebar daftar kompetisi.

### 6.2 Beranda (`/`)
1. Strip **LIVE** paling atas (badge merah berdenyut, menit/`status_detail`, skor). Kosong → "Tidak ada laga live. Laga berikutnya: Arsenal vs Chelsea, 21:00 WIB".
2. **Hari ini** dikelompokkan per kompetisi (logo + nama liga), urut prioritas: kompetisi favorit → Liga Champions → 5 liga top → lainnya.
3. Liga terkunci (`locked`) disembunyikan secara default; toggle "Tampilkan laga tidak tersedia".

### 6.3 Kartu pertandingan (`MatchCard`)
```
┌─────────────────────────────────────────┐
│ [badge] Arsenal        2   ● 67'  LIVE  │
│ [badge] Chelsea        1         ▶ Tonton│
└─────────────────────────────────────────┘
```
- Belum mulai: jam kick-off WIB + countdown jika < 1 jam.
- Selesai: "FT" + skor, tombol tonton disembunyikan.
- Warna aksen kecil dari `teams.*.color`.
- Fallback badge: lingkaran dengan `code` tim (mis. "ARS") jika gambar gagal.

### 6.4 Halaman tonton (`/match/[id]`)
```
┌──────────────── Header skor ────────────────┐
│ Arsenal  2 – 1  Chelsea   · 67' · Premier League R15 │
├────────────────────────────────────────────┤
│                                            │
│            IFRAME 16:9 (embedUrl)          │
│                                            │
├────────────────────────────────────────────┤
│ Sumber: [Stream 1 HD · EN] [Stream 2 · ES] [Stream 3] │
├────────────────────────────────────────────┤
│ Info: Stadion, kota · Wasit · Pelatih      │
└────────────────────────────────────────────┘
```
- Klik "Tonton" → panggil `/api/match/[id]` → muat sumber pertama yang `hd: true`, kalau tidak ada pakai yang pertama.
- **Ganti sumber** satu klik; simpan pilihan terakhir di `localStorage`.
- Tombol "Stream bermasalah? Coba sumber lain" di bawah player (iframe lintas domain tidak bisa dideteksi error-nya, jadi pengguna yang memutuskan).
- Belum ada sumber (laga belum mulai) → countdown + "Stream biasanya muncul menjelang kick-off", auto-refresh tiap 2 menit mulai 15 menit sebelum kick-off.
- Skor di header di-poll dari `/api/matches?status=live` (yang sudah di-cache), bukan dari `detail`.
- Mode teater / fullscreen (atribut `allow="fullscreen"` + `allowFullScreen`).
- Peringatan kecil: "Iklan di dalam player berasal dari penyedia stream."

### 6.5 Jadwal & Hasil
- `DateStrip` horizontal: Kemarin · Hari ini · Besok · +5 hari (jadwal) / −7 hari (hasil).
- Filter chip kompetisi.

### 6.6 Favorit
- Simpan tim/kompetisi favorit di `localStorage` (tanpa login).
- Favorit dinaikkan ke atas di semua daftar.

### 6.7 State wajib di setiap daftar
Loading (skeleton), kosong, error (tombol coba lagi), kuota habis (banner, data cache terakhir), offline.

---

## 7. Desain visual

- **Tema**: dark-first (nyaman menonton malam), mode terang opsional lewat tombol di header. Nilai tema terang ada di `app/globals.css`.
- **Warna** (tema gelap)
  - Latar `#0B0F14`, permukaan `#131A22`, garis `#1F2A36`
  - Teks utama `#E6EDF3`, teks sekunder `#8B98A5`
  - Aksen (hijau lapangan) `#22C55E`
  - Live `#EF4444`
- **Tipografi**: Inter (UI), angka skor `tabular-nums` agar tidak bergeser.
- **Spasi**: kelipatan 4 px; radius 12 px kartu, 8 px tombol.
- **Target sentuh** minimal 44 px; kontras teks ≥ 4.5:1.
- **Breakpoint**: mobile < 640, tablet 640–1024, desktop > 1024 (desktop: player 2/3 + daftar live 1/3 di samping).

---

## 8. Non-fungsional

| Aspek | Target |
|---|---|
| Performa | LCP < 2,5 dtk di 4G; JS awal < 150 KB |
| Gambar | `next/image` untuk badge/logo, atau `<img loading="lazy">` jika domain CDN berubah-ubah |
| SEO | Judul halaman per laga ("Arsenal vs Chelsea – Live") — opsional, mengingat risiko hukum di §1 |
| Keamanan | Key hanya di env server; rate-limit 60 req/menit per IP di `/api/*`; CSP `frame-src` hanya untuk host embed yang dikenal (rincian: security-policies.md) |
| Observabilitas | Log pemakaian kuota harian; halaman `/admin/quota` sederhana |
| Zona waktu | Simpan & olah dalam UTC, tampilkan di zona browser (default WIB) |

---

## 9. Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Kuota 1.000/hari habis | Cache bersama, single-flight, rem kuota, polling adaptif |
| Stream mati / lambat | Banyak sumber + tombol ganti sumber |
| Struktur respons API berubah | Validasi Zod, field opsional, log error |
| Domain embed diblokir ISP | Di luar kendali aplikasi; beri tahu pengguna |
| Liga favorit pengguna (mis. Liga 1) tidak tersedia | Jelaskan di halaman "Tentang"; upgrade paket jika perlu |
| Masalah hak siar | Pemakaian pribadi, tanpa monetisasi, siap takedown |
| SportSRC berhenti beroperasi | Lapisan `lib/sportsrc/` terpisah agar penyedia bisa diganti |
