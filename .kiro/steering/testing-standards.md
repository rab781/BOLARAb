---
inclusion: always
---

# Standar Pengujian — BOLARAb

Prinsip utama: **tes tidak boleh memakai kuota SportSRC.** Kuota Free hanya 1.000 request/hari (design.md §1) dan dipakai bersama oleh produksi. Semua tes otomatis berjalan terhadap fixture/mock; satu-satunya panggilan ke API asli adalah *smoke test manual* (§7).

---

## 1. Library wajib

| Kebutuhan | Library | Catatan |
|---|---|---|
| Test runner & assertion | **Vitest** | Gaya `expect` (kompatibel Jest). Jangan pakai Jest. |
| Lingkungan DOM | **jsdom** (via Vitest `environment`) | Hanya untuk tes komponen (`*.test.tsx`). |
| Tes komponen React | **@testing-library/react** + **@testing-library/user-event** + **@testing-library/jest-dom** | Query berdasar peran/teks, bukan class/ID. |
| Mock HTTP | **MSW** (Mock Service Worker) v2, mode `node` | Mencegat `fetch` ke `api.sportsrc.org`. |
| Waktu | `vi.useFakeTimers()` + `vi.setSystemTime()` | Untuk TTL cache, `expiresAt`, countdown. |
| E2E | **Playwright** | Chromium + WebKit mobile (iPhone 13) — mayoritas pengguna di HP. |
| Coverage | `@vitest/coverage-v8` | |

Dilarang: `nock`, `jest`, `enzyme`, `sinon`, snapshot test untuk komponen utuh (rapuh; snapshot hanya boleh untuk output mapper JSON).

---

## 2. Organisasi berkas

```
bolarab/
├─ lib/
│  ├─ cache.ts
│  ├─ cache.test.ts                 # unit test: SEBELAH file yang dites
│  └─ sportsrc/
│     ├─ mappers.ts
│     └─ mappers.test.ts
├─ components/
│  ├─ MatchCard.tsx
│  └─ MatchCard.test.tsx
├─ app/api/matches/
│  ├─ route.ts
│  └─ route.test.ts                 # integrasi route handler
├─ fixtures/                        # JSON asli dari SportSRC (task.md T0.3–T0.4)
│  ├─ matches-inprogress.json
│  ├─ matches-notstarted.json
│  ├─ matches-finished.json
│  ├─ detail.json
│  ├─ detail-no-sources.json
│  └─ account.json
├─ tests/
│  ├─ setup.ts                      # jest-dom, MSW server start/reset/close
│  ├─ msw/
│  │  ├─ server.ts                  # setupServer(...handlers)
│  │  └─ handlers.ts                # handler default → fixtures/
│  ├─ factories/                    # pembuat data uji: makeMatch(), makeLeague(), makeSource()
│  │  └─ match.ts
│  └─ e2e/
│     ├─ home.spec.ts
│     └─ watch.spec.ts
├─ vitest.config.ts
└─ playwright.config.ts
```

Aturan:
- Unit & integrasi: `*.test.ts(x)` **di sebelah** file sumber.
- E2E: `tests/e2e/*.spec.ts` (akhiran `.spec` membedakan dari Vitest).
- `fixtures/` berisi **respons asli** (boleh dipangkas, jangan dikarang). Data karangan dibuat lewat `tests/factories/`.
- Sebelum di-commit, URL `embedUrl` di fixture diganti `https://embed.test/?id=…` agar link asli tidak tersebar di repo.

---

## 3. Piramida & cakupan

| Lapisan | Apa yang dites | Target coverage (lines) |
|---|---|---|
| Unit — `lib/**` | cache, single-flight, SWR, quota, mapper, schema Zod, util waktu | **≥ 90%** |
| Integrasi — `app/api/**` | route handler + cache memori + MSW | **≥ 85%** |
| Komponen — `components/**` | render tiap varian & state, interaksi | **≥ 70%** |
| E2E — `tests/e2e` | 2 alur kritis (§6) | tidak diukur |
| **Global** | | **≥ 80%** (gagal CI jika di bawah) |

Dikecualikan dari coverage: `app/**/page.tsx`, `app/layout.tsx`, `*.config.*`, `tests/**`, `fixtures/**`, tipe murni.

Konfigurasi di `vitest.config.ts`:

```ts
coverage: {
  provider: "v8",
  include: ["lib/**", "components/**", "app/api/**"],
  thresholds: { lines: 80, functions: 80, branches: 75, statements: 80 },
}
```

---

## 4. Pola unit test

Struktur **Arrange – Act – Assert**, satu perilaku per `it`, nama dalam bahasa Indonesia yang menjelaskan perilaku:

```ts
// lib/cache.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { cached, resetCache } from "./cache";

describe("cached()", () => {
  beforeEach(() => {
    resetCache();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
  });

  it("memanggil fetcher sekali untuk 20 permintaan bersamaan (single-flight)", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true });

    await Promise.all(Array.from({ length: 20 }, () => cached("k", 60, fetcher)));

    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("menyajikan data basi dan memperbarui di latar setelah TTL lewat", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce("lama").mockResolvedValueOnce("baru");
    await cached("k", 60, fetcher);

    vi.advanceTimersByTime(61_000);
    const result = await cached("k", 60, fetcher);

    expect(result.value).toBe("lama");
    expect(result.stale).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
```

Kasus wajib per modul:

| Modul | Kasus minimum |
|---|---|
| `lib/cache.ts` | hit, miss, single-flight, SWR, fetcher gagal → cache lama tetap disajikan |
| `lib/quota.ts` | multiplier 1× / 2× (< 100) / berhenti (0), reset 00:00 UTC |
| `lib/sportsrc/schemas.ts` | semua fixture lolos; field opsional hilang tetap lolos; tipe salah gagal |
| `lib/sportsrc/mappers.ts` | Unix detik → ISO UTC; `sources` kosong → `[]`; liga `locked` |
| `lib/sportsrc/client.ts` | header `X-API-KEY` terkirim; 403/404/5xx/timeout → error class yang benar |
| `lib/time.ts` | format WIB, pergantian hari di 00:00 WIB vs UTC, countdown |

---

## 5. Integrasi & mocking

### 5.1 MSW untuk upstream

```ts
// tests/msw/handlers.ts
import { http, HttpResponse } from "msw";
import inprogress from "@/fixtures/matches-inprogress.json";
import detail from "@/fixtures/detail.json";

const BASE = "https://api.sportsrc.org/v3/";

export const handlers = [
  http.get(BASE, ({ request }) => {
    const url = new URL(request.url);
    const type = url.searchParams.get("type");
    const headers = { "X-RateLimit-Remaining": "900" };
    if (type === "matches") return HttpResponse.json(inprogress, { headers });
    if (type === "detail") return HttpResponse.json(detail, { headers });
    return HttpResponse.json({ success: false }, { status: 404 });
  }),
];
```

- `tests/setup.ts`: `server.listen({ onUnhandledFrame: "error" })` — request ke host yang tidak di-mock **menggagalkan** tes. Ini pengaman kuota.
- Override per tes dengan `server.use(...)` untuk skenario 403, 500, timeout (`delay(9000)`), header kuota `0`.

### 5.2 Tes route handler

Panggil fungsi `GET` langsung dengan `new Request(...)`, jangan menjalankan server:

```ts
// app/api/matches/route.test.ts
it("mengembalikan 400 INVALID_QUERY untuk status tak dikenal", async () => {
  const res = await GET(new Request("http://localhost/api/matches?status=foo"));
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({ error: { code: "INVALID_QUERY" } });
});
```

Kasus wajib per route: sukses + bentuk respons sesuai [api-standards.md](api-standards.md) §3, query tidak valid, upstream 404/5xx/timeout, kuota habis dengan & tanpa cache, header `Cache-Control`.

### 5.3 Apa yang di-mock dan tidak

| Mock | Jangan mock |
|---|---|
| `fetch` ke SportSRC (MSW) | `lib/cache.ts` dalam tes route (pakai adapter memori asli) |
| Waktu (`vi.setSystemTime`) | Zod schema |
| Upstash Redis → adapter memori | Mapper |
| `localStorage` (jsdom sudah ada) | Komponen anak dalam tes komponen |

`vi.mock()` modul internal hanya sebagai pilihan terakhir dan harus diberi komentar alasannya.

---

## 6. Tes komponen & E2E

### Komponen
- Query prioritas: `getByRole` → `getByLabelText` → `getByText`. `getByTestId` hanya jika tidak ada alternatif.
- Interaksi lewat `userEvent`, bukan `fireEvent`.
- Wajib dites: `MatchCard` (3 varian), `SourcePicker` (pilih & ganti sumber), `StreamPlayer` (iframe **tanpa** atribut `sandbox`, ada `allow="fullscreen"`), `EmptyState`/`ErrorState`.

```tsx
it("iframe stream tidak memiliki atribut sandbox", () => {
  render(<StreamPlayer source={makeSource()} />);
  const frame = screen.getByTitle(/stream/i);
  expect(frame).not.toHaveAttribute("sandbox");
  expect(frame).toHaveAttribute("allow", expect.stringContaining("fullscreen"));
});
```

### E2E (Playwright)
- Server dijalankan dengan `SPORTSRC_MODE=fixtures` (lihat [deployment-workflow.md](deployment-workflow.md) §2) → data dari `fixtures/`, nol panggilan upstream.
- Iframe diarahkan ke halaman dummy lokal; E2E **tidak** menguji isi stream.
- Alur wajib:
  1. `home.spec.ts`: beranda menampilkan laga live → klik "Tonton" → masuk `/match/[id]`.
  2. `watch.spec.ts`: iframe tampil → ganti sumber → `src` iframe berubah; laga tanpa sumber → countdown tampil.
- Viewport: 375×812 (mobile) dan 1280×800.

---

## 7. Smoke test API asli (manual)

- Skrip `scripts/smoke.ts` memanggil `account` (tidak memakai kuota) lalu satu `matches` dan satu `detail`, memvalidasi dengan schema Zod.
- Dijalankan **manual** (`npm run smoke`) setelah perubahan schema/mapper atau saat curiga API berubah. **Tidak** dijalankan di CI.
- Jika gagal karena perubahan bentuk respons: perbarui fixture dari respons baru, lalu perbaiki schema.

---

## 8. Perintah

| Perintah | Isi |
|---|---|
| `npm test` | `vitest run` |
| `npm run test:watch` | `vitest` |
| `npm run test:coverage` | `vitest run --coverage` |
| `npm run test:e2e` | `playwright test` |
| `npm run smoke` | `tsx scripts/smoke.ts` (memakai kuota asli) |

Definisi selesai untuk setiap task di [task.md](../../task.md) yang menyentuh `lib/`, `app/api/`, atau `components/`: tes baru/terkait ditulis dan `npm test` hijau.
