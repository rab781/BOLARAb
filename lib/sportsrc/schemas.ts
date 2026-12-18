import { z } from "zod";

// Schema respons mentah SportSRC v3 (dokumentasi: https://sportsrc.org/docs/).
// Dibuat longgar: field yang tidak pasti → nullish. Field yang tidak dipakai dibuang (default zod).
// PERHATIAN: disusun dari dokumentasi; cocokkan dengan respons asli saat Fase 0 (npm run smoke).

const id = z.union([z.string(), z.number()]).transform(String);

/** Skor bisa angka, string angka, atau null. */
const scoreValue = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value === null || value === undefined || value === "") return null;
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n : null;
  });

/** Nilai teks yang kadang dikirim sebagai angka (mis. round). */
const looseText = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((value) => (value === null || value === undefined ? null : String(value)));

/** Orang (wasit, pelatih) bisa string atau objek dengan `name`. */
const person = z
  .union([z.string(), z.object({ name: z.string().nullish() }).loose(), z.null()])
  .optional()
  .transform((value) => {
    if (!value) return null;
    return typeof value === "string" ? value : (value.name ?? null);
  });

export const upstreamTeamSchema = z.object({
  name: z.string(),
  code: z.string().nullish(),
  color: z.string().nullish(),
  badge: z.string().nullish(),
});

export const upstreamScoreSchema = z
  .object({
    current: z.object({ home: scoreValue, away: scoreValue }).nullish(),
    display: looseText,
  })
  .nullish();

export const upstreamLeagueSchema = z.object({
  name: z.string(),
  country: z.string().nullish(),
  flag: z.string().nullish(),
  logo: z.string().nullish(),
  season: looseText,
  round: looseText,
  locked: z.boolean().nullish(),
});

export const upstreamMatchSchema = z.object({
  id,
  title: z.string().nullish(),
  timestamp: z.number(),
  status: z.string(),
  status_detail: looseText,
  round: looseText,
  has_stream: z.boolean().nullish(),
  teams: z.object({ home: upstreamTeamSchema, away: upstreamTeamSchema }),
  score: upstreamScoreSchema,
});

export const upstreamMatchesResponseSchema = z.object({
  success: z.boolean(),
  data: z.array(
    z.object({
      league: upstreamLeagueSchema,
      matches: z.array(upstreamMatchSchema),
    }),
  ),
});

export const upstreamSourceSchema = z.object({
  id,
  streamNo: z.number().nullish(),
  embedUrl: z.string(),
  /** Unix detik */
  expiresAt: z.number().nullish(),
  source: z.string().nullish(),
  hd: z.boolean().nullish(),
  language: z.string().nullish(),
});

/**
 * Respons asli (9 Des 2026) berbentuk bertingkat:
 *   data: { match_info: {…laga, league}, sources: [], info: { venue, referee, managers } }
 * sedangkan dokumentasi menulisnya datar (semua di bawah `data`). Keduanya diterima:
 * bentuk bertingkat diratakan dulu sebelum divalidasi.
 */
function flattenDetailData(data: unknown): unknown {
  if (typeof data !== "object" || data === null || !("match_info" in data)) return data;
  const {
    match_info: matchInfo,
    info,
    ...rest
  } = data as {
    match_info: unknown;
    info?: unknown;
    [key: string]: unknown;
  };
  return {
    ...(typeof info === "object" && info !== null ? info : {}),
    ...(typeof matchInfo === "object" && matchInfo !== null ? matchInfo : {}),
    ...rest,
  };
}

export const upstreamDetailResponseSchema = z.object({
  success: z.boolean(),
  data: z.preprocess(
    flattenDetailData,
    upstreamMatchSchema.extend({
      league: upstreamLeagueSchema,
      venue: z
        .object({
          stadium: z.string().nullish(),
          city: z.string().nullish(),
        })
        .nullish(),
      referee: person,
      managers: z.object({ home: person, away: person }).nullish(),
      sources: z.array(upstreamSourceSchema).nullish(),
    }),
  ),
});

export const upstreamAccountResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    plan: looseText,
    limit_daily: scoreValue,
    usage_today: scoreValue,
    remaining: scoreValue,
    reset_in: looseText,
  }),
});

export type UpstreamMatch = z.infer<typeof upstreamMatchSchema>;
export type UpstreamLeague = z.infer<typeof upstreamLeagueSchema>;
export type UpstreamMatchesResponse = z.infer<typeof upstreamMatchesResponseSchema>;
export type UpstreamDetailResponse = z.infer<typeof upstreamDetailResponseSchema>;
export type UpstreamAccountResponse = z.infer<typeof upstreamAccountResponseSchema>;
