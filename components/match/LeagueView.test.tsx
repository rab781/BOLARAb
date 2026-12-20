// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { LeagueView } from "@/components/match/LeagueView";
import { makeMatch } from "@/tests/factories/match";
import { server } from "@/tests/msw/server";
import { renderWithQuery } from "@/tests/render";

const meta = { cachedAt: "2026-12-19T12:00:00Z", stale: false, quotaLow: false };
const serieA = {
  slug: "italy-serie-a",
  name: "Serie A",
  country: "Italy",
  logo: null,
  flag: null,
  isLocked: false,
};
const laLiga = { ...serieA, slug: "spain-la-liga", name: "La Liga", country: "Spain" };

function mockLists() {
  server.use(
    http.get("*/api/matches", ({ request }) => {
      const status = new URL(request.url).searchParams.get("status");
      const data =
        status === "upcoming"
          ? [
              { league: serieA, matches: [makeMatch({ id: "1", status: "notstarted" })] },
              { league: laLiga, matches: [makeMatch({ id: "2", status: "notstarted" })] },
            ]
          : [];
      return HttpResponse.json({ data, meta });
    }),
  );
}

describe("LeagueView", () => {
  it("menampilkan nama liga dan hanya laga liga itu", async () => {
    mockLists();
    renderWithQuery(<LeagueView slug="italy-serie-a" />);

    expect(await screen.findByRole("heading", { level: 1, name: "Serie A" })).toBeVisible();
    expect(screen.getByText("Italy", { selector: "header p" })).toBeVisible();
    expect(await screen.findByRole("heading", { level: 3, name: "Serie A" })).toBeVisible();
    expect(screen.queryByText("La Liga")).not.toBeInTheDocument();
    expect(await screen.findByText("Tidak ada laga Serie A yang sedang live")).toBeVisible();
    expect(screen.getByRole("link", { name: "Jadwal Serie A hari lain" })).toHaveAttribute(
      "href",
      "/jadwal?liga=italy-serie-a",
    );
  });

  it("liga tanpa laga hari ini memakai nama dari slug", async () => {
    mockLists();
    renderWithQuery(<LeagueView slug="england-premier-league" />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "England Premier League" }),
    ).toBeVisible();
    expect(
      await screen.findByText("Tidak ada laga England Premier League lagi hari ini"),
    ).toBeVisible();
  });

  it("slug tidak sah: tidak meminta data dan menawarkan jadwal", async () => {
    renderWithQuery(<LeagueView slug="Bukan Slug!" />);

    expect(screen.getByText("Kompetisi tidak ditemukan")).toBeVisible();
    expect(screen.getByRole("link", { name: "Lihat jadwal semua kompetisi" })).toHaveAttribute(
      "href",
      "/jadwal",
    );
  });
});
