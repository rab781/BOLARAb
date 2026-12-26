---
inclusion: always
---

# Standar API — BOLARAb

Dokumen ini mengatur **API internal** BOLARAb (Route Handler Next.js di `app/api/**`) dan cara memanggil **API upstream** SportSRC.
Arsitektur dan alasan keputusan ada di [design.md](../../design.md) §3–§4. Jika ada perbedaan, design.md yang menentukan *apa* yang dibangun; dokumen ini menentukan *bagaimana* menulisnya.

---

## 1. Prinsip

1. **Browser hanya bicara ke `/api/*` milik kita.** Tidak ada kode klien yang memanggil `api.sportsrc.org`.
2. **Semua endpoint internal adalah `GET` read-only.** Aplikasi tidak menyimpan data pengguna di server (favorit ada di `localStorage`).
3. **Setiap respons upstream divalidasi Zod** sebelum dipakai atau di-cache.
4. **Setiap respons internal lewat cache** (lihat design.md §4.2) — tidak ada route yang memanggil upstream tanpa `cached()`.
5. **Bentuk respons internal stabil**, terlepas dari perubahan bentuk respons SportSRC. Mapping dilakukan di `lib/sportsrc/mappers.ts`.

---

## 2. Penamaan endpoint

| Aturan | Benar | Salah |
|---|---|---|
| Kata benda, bukan kata kerja | `/api/matches` | `/api/getMatches` |
| Jamak untuk koleksi, `[id]` untuk satu item | `/api/matches`, `/api/match/[id]`* | `/api/matchList` |
| huruf kecil, pisah `-` | `/api/live-count` | `/api/liveCount`, `/api/live_count` |
| Filter lewat query string | `/api/matches?status=live&date=2026-12-09` | `/api/matches/live/2026-12-09` |
| Parameter query `snake_case` hanya jika meniru upstream; selain itu satu kata | `status`, `date`, `league` | `matchStatus` |

\* `/api/match/[id]` (tunggal) dipertahankan sesuai design.md agar tidak bertabrakan; endpoint baru untuk satu item boleh memakai pola `/api/<koleksi>/[id]`.

### Endpoint yang ada

| Method | Path | Query | Auth | Keterangan |
|---|---|---|---|---|
| GET | `/api/matches` | `status` = `live` \| `upcoming` \| `finished` (wajib), `date` = `YYYY-MM-DD` (opsional, default hari ini zona `Asia/Jakarta`) | Publik | Daftar laga dikelompokkan per kompetisi |
| GET | `/api/match/[id]` | — | Publik | Detail laga + `sources[]` (link stream) |
| GET | `/api/quota` | — | `ADMIN_TOKEN` | Pemakaian kuota SportSRC |

Nilai `status` internal **tidak** sama dengan upstream. Mapping:

| Internal | Upstream `status` |
|---|---|
| `live` | `inprogress` |
| `upcoming` | `notstarted` |
| `finished` | `finished` |

---

## 3. Format respons sukses

Semua respons sukses berbentuk:

```jsonc
{
  "data": { /* atau [] */ },
  "meta": {
    "cachedAt": "2026-12-09T13:05:00.000Z", // kapan data diambil dari upstream (ISO 8601 UTC)
    "stale": false,                          // true jika disajikan dari cache basi (SWR / kuota habis)
    "quotaLow": false                        // true jika sisa kuota < 100 → klien perlambat polling
  }
}
```

### Contoh `GET /api/matches?status=live`

```json
{
  "data": [
    {
      "league": {
        "slug": "premier-league",
        "name": "Premier League",
        "country": "England",
        "logo": "https://…/logo.png",
        "isLocked": false
      },
      "matches": [
        {
          "id": "12345",
          "kickoff": "2026-12-09T12:30:00.000Z",
          "status": "inprogress",
          "statusText": "67'",
          "round": "Round 15",
          "hasStream": true,
          "isLocked": false,
          "home": { "name": "Arsenal", "code": "ARS", "color": "#EF0107", "badge": "https://…" },
          "away": { "name": "Chelsea", "code": "CHE", "color": "#034694", "badge": "https://…" },
          "score": { "home": 2, "away": 1 }
        }
      ]
    }
  ],
  "meta": { "cachedAt": "2026-12-09T13:05:00.000Z", "stale": false, "quotaLow": false }
}
```

### Contoh `GET /api/match/12345`

```json
{
  "data": {
    "id": "12345",
    "title": "Arsenal vs Chelsea",
    "kickoff": "2026-12-09T12:30:00.000Z",
    "status": "inprogress",
    "statusText": "67'",
    "league": { "slug": "premier-league", "name": "Premier League", "round": "Round 15", "logo": "https://…" },
    "home": { "name": "Arsenal", "code": "ARS", "badge": "https://…" },
    "away": { "name": "Chelsea", "code": "CHE", "badge": "https://…" },
    "score": { "home": 2, "away": 1 },
    "venue": { "stadium": "Emirates Stadium", "city": "London" },
    "referee": "Michael Oliver",
    "managers": { "home": "…", "away": "…" },
    "sources": [
      { "id": "s1", "label": "Stream 1", "embedUrl": "https://…", "hd": true, "language": "en" }
    ],
    "sourcesExpireAt": "2026-12-09T13:10:00.000Z"
  },
  "meta": { "cachedAt": "2026-12-09T13:05:00.000Z", "stale": false, "quotaLow": false }
}
```

Konvensi field respons internal:
- `camelCase`.
- Waktu selalu **ISO 8601 UTC** string (bukan Unix detik). Konversi dari `timestamp`/`expiresAt` upstream dilakukan di mapper.
- Field yang tidak ada → `null`, bukan dihilangkan, untuk field yang didefinisikan di tipe. Field yang tidak relevan untuk tampilan tidak diteruskan.
- `sources` **selalu array** (boleh kosong) — kosong berarti stream belum tersedia.

---

## 4. Format error

```jsonc
{
  "error": {
    "code": "INVALID_QUERY",          // konstanta UPPER_SNAKE, stabil, untuk logika klien
    "message": "status harus live, upcoming, atau finished", // untuk manusia (Bahasa Indonesia)
    "retryable": false,               // apakah klien boleh mencoba lagi otomatis
    "details": { "field": "status" }  // opsional
  }
}
```

Jangan pernah meneruskan isi error mentah dari SportSRC, stack trace, atau API key ke klien.

### Kode status HTTP & kode error

| HTTP | `code` | Kapan | `retryable` |
|---|---|---|---|
| 200 | — | Sukses (termasuk `meta.stale: true`) | — |
| 400 | `INVALID_QUERY` | Query tidak valid (Zod gagal) | false |
| 401 | `UNAUTHORIZED` | `/api/quota` tanpa/ salah token | false |
| 403 | `FORBIDDEN` | Request lintas situs (`Sec-Fetch-Site: cross-site`) ke `/api/*` (security-policies.md §7) | false |
| 404 | `MATCH_NOT_FOUND` | Upstream 404 (laga tanpa stream / bukan bola) | false |
| 403 → 404 | `MATCH_LOCKED` | Laga di kompetisi terkunci paket Free; dikirim sebagai **404** agar klien tidak mengira masalah izin | false |
| 405 | `METHOD_NOT_ALLOWED` | Method selain GET | false |
| 429 | `RATE_LIMITED` | Rate limit per IP terlampaui (design.md §8). Sertakan header `Retry-After` | true |
| 502 | `UPSTREAM_ERROR` | SportSRC 5xx / respons tidak lolos Zod | true |
| 503 | `QUOTA_EXHAUSTED` | Kuota harian habis **dan** tidak ada cache sama sekali. Jika ada cache → 200 + `stale: true` | true |
| 504 | `UPSTREAM_TIMEOUT` | Upstream > 8 detik | true |
| 500 | `INTERNAL_ERROR` | Bug di kode kita | false |

Helper wajib: `lib/http/respond.ts` mengekspor `ok(data, meta)`, `fail(code, message, status, extra?)`, dan `errorToResponse(err)` (memetakan error class dari `lib/sportsrc/client.ts` ke tabel di atas). Route tidak boleh membangun `NextResponse.json` error secara manual.

---

## 5. Header

| Header | Nilai | Di mana |
|---|---|---|
| `Cache-Control` | `public, max-age=0` | Semua GET publik sukses |
| `CDN-Cache-Control` | `public, s-maxage=<sisa ttl>, stale-while-revalidate=<maks 30>` | Sama; dipisah agar browser tidak ikut memakai salinan basi |
| `Cache-Control` | `no-store` | `/api/quota`, semua respons error 4xx/5xx |
| `Retry-After` | detik | 429, 503 |
| `Content-Type` | `application/json; charset=utf-8` | Semua |

TTL per endpoint mengikuti design.md §4.2 dan dikalikan `ttlMultiplier()` dari `lib/quota.ts`.

---

## 6. Autentikasi

### 6.1 Upstream (SportSRC)
- Header `X-API-KEY: <key>` — **bukan** query `?api_key=` (agar key tidak tercatat di log URL).
- Key divalidasi dan dibaca di `lib/env.ts`, dan **hanya** dipakai oleh `lib/sportsrc/client.ts`. Kedua file diberi `import "server-only"`.
- Setiap respons upstream: baca `X-RateLimit-Remaining` → `quota.record(remaining)`.

### 6.2 Endpoint publik
- Tidak ada login/akun (design.md §2 non-tujuan). Perlindungan = rate limit per IP + cache.

### 6.3 Endpoint admin (`/api/quota`, halaman `/admin/quota`)
- Header `Authorization: Bearer <ADMIN_TOKEN>`.
- Halaman `/admin/quota` meminta token sekali, disimpan di cookie `httpOnly`, `secure`, `sameSite=strict`, berlaku 7 hari.
- Perbandingan token memakai perbandingan waktu-konstan (lihat [security-policies.md](security-policies.md)).

---

## 7. Validasi request

Setiap route mem-parse query dengan Zod di baris pertama:

```ts
// app/api/matches/route.ts
const querySchema = z.object({
  status: z.enum(["live", "upcoming", "finished"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET(req: Request) {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return fail("INVALID_QUERY", formatZodError(parsed.error), 400);
  // …
}
```

- `id` di path: `z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)`.
- `date`: dibatasi −7 s.d. +7 hari dari hari ini (sesuai rentang `DateStrip` di design.md §6.5) agar tidak membuang kuota.

---

## 8. Versioning

### 8.1 API internal
- **Tanpa prefix versi** (`/api/matches`, bukan `/api/v1/matches`). Satu-satunya konsumen adalah frontend yang di-deploy bersamaan dalam satu build, sehingga keduanya selalu sinkron.
- Perubahan harus **aditif**: menambah field atau endpoint boleh; mengganti nama/menghapus field atau mengubah tipe = *breaking*.
- Breaking change hanya boleh jika frontend diubah di commit yang sama. Klien PWA yang masih menyimpan aset lama harus tetap aman → field baru selalu opsional di sisi klien.
- Jika suatu saat API dibuka untuk pihak lain, mulai di `/api/v1/*` dan pertahankan `/api/*` sebagai alias.

### 8.2 Upstream
- Versi SportSRC dipatok di satu konstanta: `SPORTSRC_BASE_URL = "https://api.sportsrc.org/v3/"` di `lib/sportsrc/client.ts`.
- Migrasi versi upstream = ubah konstanta + schema Zod + mapper. Bentuk respons internal **tidak berubah**.
- Endpoint Premium (`standing`, `lineups`, dll.) dikendalikan feature flag `lib/features.ts` (`FEATURES.standings = false`). Route untuk fitur Premium tidak dibuat sebelum flag aktif.

---

## 9. Polling dari klien

| Data | Interval TanStack Query `refetchInterval` |
|---|---|
| Daftar live | 60 dtk (120 dtk jika `meta.quotaLow`) — proxy tetap hanya ke upstream sesuai TTL |
| Jadwal/hasil | tanpa polling; `staleTime` 10 menit |
| Detail laga | tidak di-poll; diambil ulang saat tombol Tonton ditekan atau `sourcesExpireAt` − 60 dtk terlewati |

`refetchOnWindowFocus: true` hanya untuk daftar live.
