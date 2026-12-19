// Gagal jika nama atau nilai rahasia server ikut terbawa ke bundle klien (.next/static).
// Dijalankan di CI setelah `npm run build` (deployment-workflow.md §3).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SECRET_NAMES = ["SPORTSRC_API_KEY", "UPSTASH_REDIS_REST_TOKEN", "ADMIN_TOKEN"] as const;
const STATIC_DIR = join(process.cwd(), ".next", "static");
const MIN_VALUE_LENGTH = 8;

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

let files: string[];
try {
  files = listFiles(STATIC_DIR).filter((file) => /\.(js|css|html|json|txt|map)$/.test(file));
} catch {
  console.error(`✗ ${STATIC_DIR} tidak ada. Jalankan \`npm run build\` dulu.`);
  process.exit(1);
}

const needles = SECRET_NAMES.flatMap((name) => {
  const value = process.env[name];
  const list: { label: string; text: string }[] = [{ label: name, text: name }];
  if (value && value.length >= MIN_VALUE_LENGTH) list.push({ label: `nilai ${name}`, text: value });
  return list;
});

const leaks: string[] = [];
for (const file of files) {
  const content = readFileSync(file, "utf8");
  for (const needle of needles) {
    if (content.includes(needle.text)) leaks.push(`${needle.label} di ${file}`);
  }
}

if (leaks.length > 0) {
  console.error("✗ Rahasia ditemukan di bundle klien:");
  for (const leak of leaks) console.error(`  - ${leak}`);
  process.exit(1);
}
console.log(`✓ ${files.length} file di .next/static bersih dari ${SECRET_NAMES.length} rahasia.`);
