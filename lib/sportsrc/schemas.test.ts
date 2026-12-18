import { describe, expect, it } from "vitest";

import account from "@/fixtures/account.json";
import detail from "@/fixtures/detail.json";
import detailNoSources from "@/fixtures/detail-no-sources.json";
import finished from "@/fixtures/matches-finished.json";
import inprogress from "@/fixtures/matches-inprogress.json";
import notstarted from "@/fixtures/matches-notstarted.json";

import {
  upstreamAccountResponseSchema,
  upstreamDetailResponseSchema,
  upstreamMatchesResponseSchema,
} from "./schemas";

describe("schema upstream", () => {
  it.each([
    ["matches-inprogress", inprogress],
    ["matches-notstarted", notstarted],
    ["matches-finished", finished],
  ])("fixture %s lolos schema matches", (_name, json) => {
    expect(upstreamMatchesResponseSchema.safeParse(json).success).toBe(true);
  });

  it.each([
    ["detail", detail],
    ["detail-no-sources", detailNoSources],
  ])("fixture %s lolos schema detail", (_name, json) => {
    expect(upstreamDetailResponseSchema.safeParse(json).success).toBe(true);
  });

  it("fixture account lolos schema account", () => {
    const parsed = upstreamAccountResponseSchema.parse(account);
    expect(parsed.data.remaining).toBe(account.data.remaining);
  });

  it("field opsional yang hilang tetap lolos", () => {
    const minimal = {
      success: true,
      data: [
        {
          league: { name: "Premier League" },
          matches: [
            {
              id: 5,
              timestamp: 1765283400,
              status: "notstarted",
              teams: { home: { name: "A" }, away: { name: "B" } },
            },
          ],
        },
      ],
    };
    const parsed = upstreamMatchesResponseSchema.parse(minimal);
    expect(parsed.data[0]!.matches[0]!.id).toBe("5");
  });

  it("tipe yang salah gagal", () => {
    const broken = { success: true, data: [{ league: { name: 1 }, matches: [] }] };
    expect(upstreamMatchesResponseSchema.safeParse(broken).success).toBe(false);
  });
});
