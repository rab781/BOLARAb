// Error yang dilempar lapisan sportsrc/cache; dipetakan ke HTTP oleh lib/http/respond.ts.

export class SportsrcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Upstream 403: endpoint/olahraga/kompetisi hanya untuk paket berbayar. */
export class PremiumOnlyError extends SportsrcError {}

/** Upstream 404: laga tidak ada / tanpa stream / bukan sepak bola. */
export class NotFoundError extends SportsrcError {}

/** Upstream lebih lama dari batas waktu. */
export class UpstreamTimeoutError extends SportsrcError {}

/** Upstream 5xx, status tak terduga, atau respons tidak lolos schema. */
export class UpstreamError extends SportsrcError {}

/** Kuota harian habis dan tidak ada cache untuk disajikan. */
export class QuotaExhaustedError extends SportsrcError {}
