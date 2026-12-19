// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { LeagueGroup } from "@/lib/types";
import { HomeView } from "@/components/match/HomeView";
import { makeMatch } from "@/tests/factories/match";
import { server } from "@/tests/msw/server";
import { renderWithQuery } from "@/tests/render";

const meta = { cachedAt: "2026-12-09T12:00:00Z", stale: false, quotaLow: false };
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

const league = (slug: string, name: string, isLocked = false) => ({
  slug,
  name,
  country: null,
  logo: null,
  flag: null,
  isLocked,
});

function mockLists(live: LeagueGroup[], upcoming: LeagueGroup[]) {
  server.use(
    http.get("*/api/matches", ({ request }) => {
      const status = new URL(request.url).searchParams.get("status");
      return HttpResponse.json({ data: status === "live" ? live : upcoming, meta });
    }),
  );
}

describe("HomeView", () => {
  it("menampilkan laga live dan menyembunyikan liga terkunci sampai toggle dinyalakan", async () => {
    mockLists(
      [
        { league: league("spain-la-liga", "La Liga"), matches: [makeMatch({ id: "m1" })] },
        {
          league: league("indonesia-liga-1", "Liga 1", true),
          matches: [makeMatch({ id: "m2", home: { ...makeMatch().home, name: "Arema" } })],
        },
      ],
      [],
    );
    renderWithQuery(<HomeView />);

    const liveSection = await screen.findByRole("region", { name: "Sedang live" });
    expect(await within(liveSection).findByRole("region", { name: "La Liga" })).toBeVisible();
    expect(within(liveSection).queryByText("Liga 1")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("switch", { name: /tidak tersedia/i }));
    expect(within(liveSection).getByRole("region", { name: "Liga 1" })).toBeVisible();
  });

  it("tanpa laga live: menyebut laga berikutnya", async () => {
    mockLists(
      [],
      [
        {
          league: league("england-premier-league", "Premier League"),
          matches: [makeMatch({ id: "n1", status: "notstarted", kickoff: inMinutes(120) })],
        },
      ],
    );
    renderWithQuery(<HomeView />);
    expect(await screen.findByText("Tidak ada laga live saat ini")).toBeInTheDocument();
    expect(await screen.findByText(/Berikutnya: Arsenal vs Chelsea/)).toBeInTheDocument();
  });
});
