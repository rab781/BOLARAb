# fixtures/

Respons SportSRC untuk tes dan untuk `SPORTSRC_MODE=fixtures` (pengembangan tanpa memakai kuota).

| File | Asal |
|---|---|
| `account.json` | Asli (smoke 9 Des 2026) |
| `matches-notstarted.json` | Asli, dipangkas ke beberapa laga |
| `matches-inprogress-empty.json` | Asli (saat tidak ada laga live) |
| `matches-inprogress.json` | **Turunan**: laga asli yang status & skornya diubah jadi live (saat smoke tidak ada laga live) |
| `matches-finished.json` | **Turunan**: laga asli yang diubah jadi selesai |
| `detail.json` | Asli, `embedUrl` disamarkan ke `https://embed.test/…` |
| `detail-no-sources.json` | **Turunan** dari `detail.json`: `sources` kosong, `managers` diisi |

Catatan bentuk respons asli (berbeda dari dokumentasi SportSRC per 9 Des 2026):
- `detail` membungkus data laga di `data.match_info` dan venue/wasit/pelatih di `data.info`.
- `timestamp` dalam **milidetik**; `expiresAt` dalam detik.
- `id` laga berupa slug buram hingga ±68 karakter — teruskan apa adanya.

`npm run smoke -- --save` menyimpan respons asli terbaru ke `fixtures/real/` (tidak di-commit).
Fixture di folder ini diperbarui manual dari sana bila bentuk respons berubah.

Saat mode fixtures, `lib/sportsrc/fixtures-client.ts` menggeser tanggal semua laga ke hari ini
(jam tetap) dan memperbarui `expiresAt` agar link selalu "berlaku".
