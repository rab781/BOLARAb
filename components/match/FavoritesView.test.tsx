// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { FavoritesView } from "@/components/match/FavoritesView";
import { makeMatch } from "@/tests/factories/match";
import { server } from "@/tests/msw/server";
import { renderWithQuery } from "@/tests/render";

const meta = { cachedAt: "2026-12-22T12:00:00Z", stale: false, quotaLow: false };
const team = (name: string) => ({ ...makeMatch().home, name });
const serieA = {
  slug: "italy-serie-a",
  name: "Serie A",
  country: "Italy",
  logo: null,
  flag: null,
  isLocked: false,
};

beforeEach(() => {
  window.localStorage.clear();
  server.use(
    http.get("*/api/matches", ({ request }) => {
      const isLive = new URL(request.url).searchParams.get("status") === "live";
      const matches = [
        makeMatch({ id: "1", home: team("Como"), away: team("Lecce") }),
        makeMatch({ id: "2", home: team("Roma"), away: team("Torino") }),
      ];
      return HttpResponse.json({ data: isLive ? [{ league: serieA, matches }] : [], meta });
    }),
  );
});

describe("FavoritesView", () => {
  it("cari tim, favoritkan, lalu hanya laganya yang tampil; hapus kembali kosong", async () => {
    renderWithQuery(<FavoritesView />);
    expect(screen.getByText("Belum ada favorit")).toBeVisible();

    await userEvent.type(screen.getByRole("searchbox", { name: "Tambah favorit" }), "como");
    const results = await screen.findByRole("list", { name: "Hasil pencarian" });
    await userEvent.click(within(results).getByRole("button", { name: "Favoritkan Como" }));

    const live = await screen.findByRole("region", { name: "Sedang live" });
    expect(within(live).getByRole("article", { name: "Como melawan Lecce" })).toBeVisible();
    expect(within(live).queryByRole("article", { name: /Roma/ })).not.toBeInTheDocument();

    const teams = screen.getByRole("region", { name: "Tim favorit" });
    const star = within(teams).getByRole("button", { name: "Favoritkan Como" });
    expect(star).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(star);
    expect(screen.getByText("Belum ada favorit")).toBeVisible();
  });

  it("bintang kompetisi menampilkan semua laganya", async () => {
    renderWithQuery(<FavoritesView />);
    await userEvent.type(screen.getByRole("searchbox"), "serie");
    await userEvent.click(await screen.findByRole("button", { name: "Favoritkan Serie A" }));

    const live = screen.getByRole("region", { name: "Sedang live" });
    expect(within(live).getAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("region", { name: "Kompetisi favorit" })).toBeVisible();
  });

  it("kata kunci tanpa hasil: ada keterangan", async () => {
    renderWithQuery(<FavoritesView />);
    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    expect(await screen.findByText("Tidak ada hasil untuk “zzz”.")).toBeVisible();
  });
});
