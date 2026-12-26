---
inclusion: always
---

# Pedoman Keamanan — BOLARAb

Profil risiko aplikasi ini (design.md §4, §8):
- **Tidak ada akun pengguna, tidak ada database SQL, tidak ada form input bebas.** Permukaan serangan kecil.
- **Aset paling berharga: `SPORTSRC_API_KEY` dan kuota 1.000 request/hari.** Serangan paling mungkin = kuota dikuras (lewat key bocor atau banjir request ke proxy).
- **Konten pihak ketiga dimuat lewat iframe tanpa `sandbox`** (syarat SportSRC). Iklan di dalamnya di luar kendali kita.

---

## 1. Rahasia & environment

| Aturan | Detail |
|---|---|
| Rahasia hanya di server | `SPORTSRC_API_KEY`, `ADMIN_TOKEN`, `UPSTASH_REDIS_REST_TOKEN` **tidak pernah** berprefix `NEXT_PUBLIC_`. |
| Satu pintu akses | Env divalidasi & dibaca di `lib/env.ts` (Zod). File yang memakai rahasia diawali `import "server-only"` sehingga build gagal jika terimpor ke client. |
| Tidak di repo | `.env*` di `.gitignore`; hanya `.env.example` (tanpa nilai) yang di-commit. |
| Tidak di log/URL | Key dikirim lewat header `X-API-KEY`, bukan query string. Logger menyamarkan header `x-api-key`, `authorization`, `cookie`. |
| Tidak di fixture | Fixture tidak boleh berisi key; `embedUrl` asli diganti `https://embed.test/…` (testing-standards.md §2). |
| Kekuatan token | `ADMIN_TOKEN` minimal 32 byte acak (`openssl rand -base64 32`). |
| Rotasi | Jika key bocor: buat key baru di my.sportsrc.org → ganti env Vercel → redeploy → cabut key lama. Lakukan juga jika `usage_today` naik tanpa sebab. |

Pemeriksaan otomatis di CI (deployment-workflow.md §4): **gitleaks** memindai rahasia, dan skrip memastikan string `SPORTSRC_API_KEY` tidak ada di `.next/static/**` hasil build.

---

## 2. Autentikasi & otorisasi

- Endpoint publik (`/api/matches`, `/api/match/[id]`) **tanpa auth** — sengaja, karena tidak ada data pribadi. Dilindungi oleh rate limit + cache.
- Endpoint admin (`/api/quota`, `/admin/quota`):
  - `Authorization: Bearer <ADMIN_TOKEN>` atau cookie sesi admin.
  - Bandingkan dengan `crypto.timingSafeEqual` (setelah menyamakan panjang buffer), **bukan** `===`.
  - Cookie: `httpOnly`, `secure`, `sameSite=strict`, `path=/admin`, maks 7 hari. Nilai cookie = HMAC-SHA256 dari timestamp dengan `ADMIN_TOKEN`, bukan token itu sendiri.
  - Gagal 5× dari IP yang sama dalam 15 menit → blokir 15 menit.
  - Halaman admin diberi `<meta name="robots" content="noindex">` dan respons `Cache-Control: no-store`.

---

## 3. Validasi input

Semua yang masuk dari luar divalidasi Zod di batas sistem. Daftar lengkap sumber input dan aturannya:

| Sumber | Validasi |
|---|---|
| Query `status` | `z.enum(["live","upcoming","finished"])` |
| Query `date` | regex `YYYY-MM-DD`, tanggal valid, rentang −7…+7 hari |
| Path `id` | `^[A-Za-z0-9_-]{1,128}$` (id SportSRC berupa slug buram ±68 karakter; diteruskan apa adanya) |
| Path `slug` liga | `^[a-z0-9-]{1,64}$` dan harus ada di daftar kompetisi yang diketahui |
| Respons SportSRC | Schema Zod penuh; gagal → `UPSTREAM_ERROR`, **tidak** di-cache |
| `localStorage` (favorit, sumber terakhir) | Zod `safeParse`; gagal → abaikan & hapus kunci itu |
| Env | `lib/env.ts`; gagal → aplikasi tidak start |

Prinsip: **tolak, jangan perbaiki.** Input tidak valid → 400, bukan dibersihkan lalu diteruskan.

---

## 4. Data dari SportSRC = tidak dipercaya

Respons upstream diperlakukan seperti input pengguna:

- **URL** (`embedUrl`, `badge`, `logo`, `flag`, `venue.image`): validasi `z.string().url()` dan skema **wajib `https:`**. Tolak `javascript:`, `data:`, `http:`. URL gambar yang gagal validasi → tampilkan fallback (`TeamBadge` dengan `code`).
- **Host `embedUrl`**: dicocokkan dengan allowlist `EMBED_HOSTS` (diisi dari temuan task.md T0.5). Host baru yang tidak dikenal → dicatat di log dan sumber itu **disembunyikan** sampai ditinjau. Allowlist yang sama dipakai untuk CSP `frame-src`.
- **Teks** (nama tim, liga, stadion): dirender sebagai teks React biasa (otomatis di-escape). Panjang dipotong (mis. 120 karakter) di mapper.
- **Warna** (`teams.*.color`): harus cocok `^#[0-9A-Fa-f]{6}$` sebelum dipakai di `style`; selain itu abaikan.
- **Angka** (skor, timestamp): `z.number().int()` dengan batas wajar.

---

## 5. XSS

- React meng-escape teks secara default. **Dilarang** `dangerouslySetInnerHTML` di seluruh proyek (ESLint `react/no-danger: error`).
- Tidak ada atribut `href`/`src` yang berasal dari data tanpa lolos validasi §4.
- Tidak ada `eval`, `new Function`, atau `innerHTML` manual.
- `Link` ke halaman laga dibangun dari `id` yang sudah divalidasi: `/match/${id}`.

### Content Security Policy

Dipasang di `next.config.ts` (`headers()`) lewat `lib/security-headers.ts`, **tanpa nonce**. Nonce mewajibkan setiap halaman dirender per request sehingga kerangka statis (cacheComponents/PPR) hilang; sebagai gantinya script inline Next diizinkan dengan `'unsafe-inline'`. Risiko ini diterima karena tidak ada HTML dari pengguna dan `dangerouslySetInnerHTML` dilarang lint. Mode diatur `CSP_MODE` (`report-only` → `enforce`).

```
default-src 'self';
script-src 'self' 'unsafe-inline';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://{CDN_BADGE_HOST};
frame-src https://{EMBED_HOSTS};
connect-src 'self';
font-src 'self';
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none';
upgrade-insecure-requests;
```

`{CDN_BADGE_HOST}` dan `{EMBED_HOSTS}` diisi setelah Fase 0 (task.md T0.5, T0.7). Mulai dengan `Content-Security-Policy-Report-Only` selama 1 minggu, baru ditegakkan. `upgrade-insecure-requests` hanya dikirim saat ditegakkan, karena browser mengabaikannya di mode report-only.

### Header keamanan lain

| Header | Nilai |
|---|---|
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` (**jangan** `no-referrer` — iframe stream butuh Referer, design.md §3.2) |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), fullscreen=(self "https://{EMBED_HOSTS}")` |
| `X-Frame-Options` | `DENY` (situs kita tidak boleh di-iframe orang lain) |

---

## 6. Iframe stream tanpa sandbox

`sandbox` dilarang oleh SportSRC, sehingga mitigasi bergantung pada isolasi lintas-origin browser:

- Iframe berasal dari origin lain → tidak bisa membaca DOM, cookie, atau `localStorage` kita.
- Browser modern memblokir navigasi `window.top` dari iframe lintas-origin tanpa gestur pengguna; popup iklan masih mungkin saat pengguna mengklik di dalam player. **Ini risiko yang diterima** dan dijelaskan di UI ("Iklan di dalam player berasal dari penyedia stream").
- Atribut yang dipasang: `allow="fullscreen"`, `allowFullScreen`, `loading="lazy"`, `title` deskriptif. **Tidak** memberi `allow` lain (kamera, mikrofon, autoplay, payment).
- Kita tidak menyimpan data sensitif apa pun di browser, sehingga dampak skenario terburuk kecil.
- Jangan pernah menyuntikkan skrip ke iframe atau mencoba menghapus iklan (melanggar ketentuan SportSRC).

---

## 7. Penyalahgunaan & perlindungan kuota

| Ancaman | Kontrol |
|---|---|
| Banjir request ke `/api/*` | Rate limit per IP: 60 req/menit (`@upstash/ratelimit`, sliding window) → 429 + `Retry-After` |
| Request `detail` untuk ribuan `id` acak (cache miss → kuota habis) | Validasi `id`; `id` yang tidak ada di daftar `matches` ter-cache → 404 **tanpa** memanggil upstream; negative-cache 404 selama 10 menit |
| Request `date` jauh (cache miss) | Batas rentang tanggal §3 |
| Kuota menipis | Rem kuota `lib/quota.ts` (design.md §4.2); di bawah 50 → hanya daftar live & detail yang boleh ke upstream |
| Hotlink: situs lain memakai `/api/*` kita | Cek header `Origin`/`Sec-Fetch-Site` pada `/api/*`; tolak `cross-site`. Tidak ada header CORS `Access-Control-Allow-Origin` |

---

## 8. SQL Injection & injeksi lain

- **Tidak ada database SQL** → SQL injection tidak relevan. Jika kelak menambah database, wajib query berparameter / ORM, tanpa interpolasi string.
- **Redis key injection**: kunci cache dibangun hanya dari nilai yang sudah divalidasi (`matches:${status}:${date}`, `detail:${id}`), dengan prefix lingkungan (`prod:`, `preview:`). Tidak pernah memakai input mentah.
- **SSRF**: proxy hanya memanggil `SPORTSRC_BASE_URL` konstan; parameter pengguna tidak pernah menentukan host/URL tujuan. Tidak ada endpoint "proxy gambar" yang mengambil URL bebas.
- **Header injection**: nilai dari pengguna tidak pernah ditulis ke header respons.

---

## 9. Dependensi

- `npm audit --audit-level=high` di CI; gagal jika ada high/critical yang punya perbaikan.
- Dependabot (atau Renovate) mingguan untuk patch & minor.
- Kunci versi lewat `package-lock.json`; pakai `npm ci` di CI.
- Paket baru dicek dulu: popularitas, pemeliharaan, lisensi. Hindari paket untuk fungsi yang bisa ditulis < 20 baris.

---

## 10. Logging & privasi

- Tidak mencatat IP penuh; simpan hash IP (dengan salt harian) untuk rate limit.
- Tidak ada analytics pihak ketiga / cookie pelacak di versi Free. Jika ditambahkan, wajib banner persetujuan.
- Log server: route, status, durasi, cache hit/miss, sisa kuota. Tanpa header rahasia, tanpa body upstream mentah.

---

## 11. Checklist review keamanan (setiap PR)

- [ ] Tidak ada rahasia baru di kode, fixture, atau log.
- [ ] Tidak ada `NEXT_PUBLIC_` untuk nilai rahasia.
- [ ] Input baru divalidasi Zod di batas sistem.
- [ ] URL dari upstream dicek `https:` + allowlist sebelum dipakai di `src`/`href`.
- [ ] Tidak ada `dangerouslySetInnerHTML`, `eval`, `innerHTML`.
- [ ] Route baru memakai `cached()` dan rate limit.
- [ ] Perubahan CSP/allowlist disertai alasan.
