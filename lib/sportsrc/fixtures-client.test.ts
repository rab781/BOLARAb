import { describe, expect, it } from "vitest";

import { LIVE_HT_ID, UPCOMING_ID } from "@/tests/fixture-ids";

import { NotFoundError, UpstreamError } from "./errors";
import { readFixture } from "./fixtures-client";
import { upstreamDetailResponseSchema, upstreamMatchesResponseSchema } from "./schemas";

const NOW = Date.parse("2026-12-15T13:00:00Z");

describe("readFixture()", () => {
  it("menggeser tanggal laga ke hari ini dengan jam yang sama (timestamp milidetik)", () => {
    const parsed = upstreamMatchesResponseSchema.parse(
      readFixture({ type: "matches", status: "inprogress" }, NOW),
    );
    const kickoff = new Date(parsed.data[0]!.matches[0]!.timestamp).toISOString();
    expect(kickoff).toBe("2026-12-15T12:30:00.000Z");
  });

  it("detail laga live berbentuk asli (match_info) dengan sumber berlaku 5 menit", () => {
    const raw = readFixture({ type: "detail", id: LIVE_HT_ID }, NOW) as {
      data: { match_info: unknown };
    };
    expect(raw.data.match_info).toBeDefined();

    const parsed = upstreamDetailResponseSchema.parse(raw);
    expect(parsed.data.id).toBe(LIVE_HT_ID);
    expect(parsed.data.teams.home.name).toBe("Slovan Bratislava");
    expect(parsed.data.status).toBe("inprogress");
    expect(parsed.data.league.name).toBe("UEFA Champions League");
    expect(parsed.data.sources).toHaveLength(3);
    expect(parsed.data.sources![0]!.expiresAt).toBe(NOW / 1000 + 300);
    expect(parsed.data.sources![0]!.embedUrl).toContain(`id=${LIVE_HT_ID}`);
  });

  it("detail laga yang belum mulai tanpa sumber", () => {
    const parsed = upstreamDetailResponseSchema.parse(
      readFixture({ type: "detail", id: UPCOMING_ID }, NOW),
    );
    expect(parsed.data.sources).toEqual([]);
    expect(parsed.data.teams.home.name).toBe("Arsenal");
  });

  it("id tak dikenal → NotFoundError", () => {
    expect(() => readFixture({ type: "detail", id: "999" }, NOW)).toThrow(NotFoundError);
  });

  it("type/status tak dikenal → UpstreamError", () => {
    expect(() => readFixture({ type: "standing" }, NOW)).toThrow(UpstreamError);
    expect(() => readFixture({ type: "matches", status: "x" }, NOW)).toThrow(UpstreamError);
  });

  it("tidak mengubah data fixture asli antar panggilan", () => {
    const a = readFixture({ type: "matches", status: "inprogress" }, NOW);
    const b = readFixture({ type: "matches", status: "inprogress" }, NOW);
    expect(a).toEqual(b);
  });
});
