// Fase 0 + smoke test API asli (testing-standards.md §7). MEMAKAI KUOTA ASLI (±3–5 request).
//
//   npm run smoke            → cek akun, matches, detail; validasi schema; laporkan temuan
//   npm run smoke -- --save  → juga simpan respons mentah ke fixtures/real/ (embedUrl disamarkan)
//                              dan buat sandbox/test-embed.html berisi link stream asli
//
// Butuh SPORTSRC_API_KEY di .env.local.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  upstreamAccountResponseSchema,
  upstreamDetailResponseSchema,
  upstreamMatchesResponseSchema,
} from "@/lib/sportsrc/schemas";

const BASE = "https://api.sportsrc.org/v3/";
const ROOT = path.resolve(import.meta.dirname, "..");
const SAVE = process.argv.includes("--save");
const KEY = process.env.SPORTSRC_API_KEY;

type Json = Record<string, unknown>;
const findings: Record<string, string> = {};

async function call(params: Record<string, string>) {
  const url = new URL(BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: { "X-API-KEY": KEY ?? "", Origin: "http://localhost:3000" },
    signal: AbortSignal.timeout(15_000),
  });
  const rate = ["X-RateLimit-Limit", "X-RateLimit-Remaining", "X-Plan"]
    .map((h) => `${h}=${res.headers.get(h) ?? "-"}`)
    .join(" ");
  const cors = res.headers.get("Access-Control-Allow-Origin");
  console.log(`  ${params.type}: HTTP ${res.status} · ${rate}`);
  findings["Header rate limit"] = rate;
  findings["CORS (Access-Control-Allow-Origin)"] = cors ?? "tidak ada → wajib lewat proxy";
  return { status: res.status, json: (await res.json().catch(() => null)) as Json | null };
}

function check(
  label: string,
  schema: { safeParse: (v: unknown) => { success: boolean; error?: unknown } },
  json: unknown,
) {
  const result = schema.safeParse(json);
  if (result.success) {
    console.log(`  ✔ schema ${label} cocok`);
    return true;
  }
  console.log(`  ✘ schema ${label} TIDAK cocok:`);
  console.dir(result.error, { depth: 4 });
  process.exitCode = 1;
  return false;
}

function hostOf(url: unknown) {
  try {
    return new URL(String(url)).host;
  } catch {
    return "-";
  }
}

function maskEmbedUrls(json: Json) {
  const copy = structuredClone(json) as {
    data?: { id?: unknown; match_info?: { id?: unknown }; sources?: Json[] };
  };
  // Respons asli menaruh id di data.match_info; dokumentasi di data.
  const id = String(copy.data?.match_info?.id ?? copy.data?.id);
  for (const source of copy.data?.sources ?? []) {
    source.embedUrl = `https://embed.test/?id=${id}&source=${String(source.source)}`;
  }
  return copy;
}

/** Respons mentah ke fixtures/real/ (tidak di-commit). Fixture kurasi di fixtures/ tidak disentuh. */
async function save(name: string, json: unknown) {
  const dir = path.join(ROOT, "fixtures", "real");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), `${JSON.stringify(json, null, 2)}\n`);
  console.log(`  → fixtures/real/${name}`);
}

async function main() {
  if (!KEY) {
    console.error("SPORTSRC_API_KEY belum diisi di .env.local");
    process.exit(1);
  }

  console.log("1. Akun (tidak memakai kuota)");
  const account = await call({ type: "account" });
  check("account", upstreamAccountResponseSchema, account.json);
  console.log("  ", JSON.stringify(account.json?.data));
  if (SAVE && account.json) await save("account.json", account.json);

  const matches: Record<string, Json | null> = {};
  for (const status of ["inprogress", "notstarted"] as const) {
    console.log(`2. Matches status=${status}`);
    const res = await call({ type: "matches", sport: "football", status });
    matches[status] = res.json;
    check(`matches ${status}`, upstreamMatchesResponseSchema, res.json);
    if (SAVE && res.json) await save(`matches-${status}.json`, res.json);
  }

  // Saat ada laga live: apakah parameter date (UTC) ikut menyaring status inprogress?
  const liveCount = (json: Json | null | undefined) =>
    ((json?.data as Array<{ matches: unknown[] }> | undefined) ?? []).reduce(
      (n, g) => n + g.matches.length,
      0,
    );
  if (liveCount(matches.inprogress) > 0) {
    const today = new Date().toISOString().slice(0, 10);
    console.log(`2b. Matches status=inprogress&date=${today} (cek efek date pada laga live)`);
    const withDate = await call({
      type: "matches",
      sport: "football",
      status: "inprogress",
      date: today,
    });
    findings["Live tanpa date vs dengan date (UTC hari ini)"] =
      `${liveCount(matches.inprogress)} vs ${liveCount(withDate.json)}`;
  } else {
    findings["Live tanpa date vs dengan date"] =
      "tidak ada laga live saat ini — ulangi saat ada laga";
  }

  const groups = [matches.inprogress, matches.notstarted].flatMap(
    (json) => (json?.data as Array<{ league: Json; matches: Json[] }> | undefined) ?? [],
  );
  const firstBadge = groups[0]?.matches[0] as { teams?: { home?: { badge?: string } } } | undefined;
  findings["Domain CDN badge/logo"] =
    `${hostOf(firstBadge?.teams?.home?.badge)} / ${hostOf(groups[0]?.league.logo)}`;
  findings["Liga terkunci"] =
    groups
      .filter((g) => g.league.locked)
      .map((g) => g.league.name)
      .join(", ") || "-";

  const playable = groups
    .filter((g) => !g.league.locked)
    .flatMap((g) => g.matches)
    .find((m) => m.has_stream);

  if (!playable) {
    console.log(
      "3. Tidak ada laga live/akan datang yang bisa diputar saat ini — coba lagi saat ada laga.",
    );
  } else {
    console.log(`3. Detail id=${String(playable.id)} (${String(playable.title)})`);
    const detail = await call({ type: "detail", id: String(playable.id) });
    check("detail", upstreamDetailResponseSchema, detail.json);
    const sources = ((detail.json?.data as Json | undefined)?.sources as Json[] | undefined) ?? [];
    const raw = detail.json?.data as Json | undefined;
    findings["Bentuk detail"] =
      raw && "match_info" in raw ? "bertingkat (match_info/info)" : "datar (sesuai docs)";
    const ts = (raw?.match_info as Json | undefined)?.timestamp ?? raw?.timestamp;
    findings["Satuan timestamp"] = String(ts).length >= 13 ? "milidetik" : "detik";
    findings["Host embedUrl"] =
      [...new Set(sources.map((s) => hostOf(s.embedUrl)))].join(", ") || "-";
    findings["Jumlah sumber (laga ini)"] = String(sources.length);

    if (SAVE && detail.json) {
      await save("detail.json", maskEmbedUrls(detail.json));
      if (sources.length > 0) {
        await mkdir(path.join(ROOT, "sandbox"), { recursive: true });
        const frames = sources
          .map(
            (
              s,
            ) => `<h2>Stream ${String(s.streamNo)} · ${String(s.source)} · HD=${String(s.hd)} · ${String(s.language)}</h2>
<iframe src="${String(s.embedUrl)}" width="800" height="450" allow="fullscreen" allowfullscreen></iframe>`,
          )
          .join("\n");
        await writeFile(
          path.join(ROOT, "sandbox", "test-embed.html"),
          `<!doctype html><meta charset="utf-8"><title>Uji embed ${String(playable.title)}</title>
<p>Link berlaku ±5 menit sejak dibuat (${new Date().toLocaleTimeString()}). Buka lewat server http, bukan file://.</p>
${frames}\n`,
        );
        console.log("  → sandbox/test-embed.html (link asli, tidak di-commit)");
      }
    }
  }

  console.log("\nCatatan temuan (salin ke task.md):");
  for (const [k, v] of Object.entries(findings)) console.log(`| ${k} | ${v} |`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
