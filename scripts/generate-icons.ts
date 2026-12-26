// Membuat ikon PWA (public/icons/*.png) dari app/icon.svg. Jalankan ulang setelah mengubah
// icon.svg: npm run icons. Hasilnya di-commit, jadi tidak berjalan saat build.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp"; // ikut terpasang bersama next

const OUT_DIR = join(process.cwd(), "public", "icons");
const svg = readFileSync(join(process.cwd(), "app", "icon.svg"), "utf8");

/**
 * Android memotong ikon maskable menjadi lingkaran/kotak bulat; yang dijamin utuh hanya lingkaran
 * berdiameter 80% di tengah. Latar dibuat penuh dan gambarnya diperkecil agar titik merah aman.
 */
function toMaskable(source: string): string {
  const background = source.match(/<rect [^>]*\/>/)?.[0];
  if (!background) throw new Error("app/icon.svg tidak punya <rect> latar");
  return source
    .replace(
      background,
      `${background.replace(/ rx="[^"]*"/, "")}<g transform="translate(16 16) scale(.78) translate(-16 -16)">`,
    )
    .replace("</svg>", "</g></svg>");
}

async function render(source: string, size: number, name: string) {
  // viewBox 32 px pada 72 dpi: naikkan density agar vektor dirender langsung di ukuran akhir.
  await sharp(Buffer.from(source), { density: (72 * size) / 32 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(join(OUT_DIR, name));
  console.log(`public/icons/${name}`);
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  await render(svg, 192, "icon-192.png");
  await render(svg, 512, "icon-512.png");
  await render(toMaskable(svg), 512, "icon-maskable-512.png");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
