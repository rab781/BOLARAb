import "server-only";

import type { z } from "zod";

import { getEnv } from "@/lib/env";
import { recordRemaining } from "@/lib/quota";

import { NotFoundError, PremiumOnlyError, UpstreamError, UpstreamTimeoutError } from "./errors";
import { readFixture } from "./fixtures-client";
import {
  upstreamAccountResponseSchema,
  upstreamDetailResponseSchema,
  upstreamMatchesResponseSchema,
} from "./schemas";

// Satu-satunya tempat yang memanggil api.sportsrc.org (code-conventions.md §9).

export const SPORTSRC_BASE_URL = "https://api.sportsrc.org/v3/";
export const UPSTREAM_TIMEOUT_MS = 8_000;

export type UpstreamMatchStatus = "inprogress" | "notstarted" | "finished";

type Params = Record<string, string>;

async function requestJson(params: Params): Promise<unknown> {
  const env = getEnv();
  if (env.SPORTSRC_MODE === "fixtures") return readFixture(params);

  const url = new URL(SPORTSRC_BASE_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  let response: Response;
  try {
    response = await fetch(url, {
      // Key lewat header, bukan query, agar tidak tercatat di log URL (security-policies.md §1)
      headers: { "X-API-KEY": env.SPORTSRC_API_KEY ?? "", Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new UpstreamTimeoutError(`SportSRC tidak merespons dalam ${UPSTREAM_TIMEOUT_MS} ms`);
    }
    throw new UpstreamError("Gagal menghubungi SportSRC");
  }

  const remaining = response.headers.get("X-RateLimit-Remaining");
  if (remaining !== null) recordRemaining(Number(remaining));

  if (response.status === 403) throw new PremiumOnlyError("Hanya untuk paket berbayar");
  if (response.status === 404) throw new NotFoundError("Data tidak ditemukan");
  if (!response.ok) throw new UpstreamError(`SportSRC membalas HTTP ${response.status}`);

  try {
    return await response.json();
  } catch {
    throw new UpstreamError("Respons SportSRC bukan JSON");
  }
}

function parse<S extends z.ZodType>(schema: S, json: unknown, label: string): z.output<S> {
  const result = schema.safeParse(json);
  if (!result.success) {
    const where = result.error.issues
      .slice(0, 3)
      .map((issue) => issue.path.join("."))
      .join(", ");
    throw new UpstreamError(`Bentuk respons ${label} tidak sesuai schema (${where})`);
  }
  return result.data;
}

/** `date` = tanggal UTC (YYYY-MM-DD). Tanpa `date`, SportSRC memakai jendela "upcoming"-nya sendiri. */
export async function getMatches(options: { status: UpstreamMatchStatus; date?: string }) {
  const json = await requestJson({
    type: "matches",
    sport: "football",
    status: options.status,
    ...(options.date ? { date: options.date } : {}),
  });
  return parse(upstreamMatchesResponseSchema, json, "matches");
}

export async function getDetail(id: string) {
  const json = await requestJson({ type: "detail", id });
  return parse(upstreamDetailResponseSchema, json, "detail");
}

/** Tidak memakan kuota. */
export async function getAccount() {
  const json = await requestJson({ type: "account" });
  return parse(upstreamAccountResponseSchema, json, "account");
}
