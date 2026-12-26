// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DayList } from "@/components/match/DayList";
import { makeMatch } from "@/tests/factories/match";
import { server } from "@/tests/msw/server";
import { renderWithQuery } from "@/tests/render";

const navigation = vi.hoisted(() => ({ search: "", pathname: "/jadwal" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

const meta = { cachedAt: "2026-12-19T12:00:00Z", stale: false, quotaLow: false };
const league = {
  slug: "spain-la-liga",
  name: "La Liga",
  country: "Spain",
  logo: null,
  flag: null,
  isLocked: false,
};

/** Catat query ?date= yang diminta dan balas satu laga. */
function mockMatches() {
  const requested: (string | null)[] = [];
  server.use(
    http.get("*/api/matches", ({ request }) => {
      requested.push(new URL(request.url).searchParams.get("date"));
      return HttpResponse.json({
        data: [{ league, matches: [makeMatch()] }],
        meta,
      });
    }),
  );
  return requested;
}

beforeEach(() => {
  // Sabtu 19 Des 2026, 14:00 WIB. Hanya Date yang dipalsukan agar timer react-query tetap jalan.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-19T07:00:00Z") });
  scrollToMock.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  navigation.search = "";
  navigation.pathname = "/jadwal";
});

// Strip hanya menggulir dirinya sendiri (bukan scrollIntoView, yang ikut menggeser halaman di HP).
const scrollToMock = vi.fn();
HTMLElement.prototype.scrollTo = scrollToMock as unknown as HTMLElement["scrollTo"];

describe("DayList", () => {
  it("tanpa ?tanggal menampilkan hari ini dan tidak mengirim date", async () => {
    const requested = mockMatches();
    renderWithQuery(<DayList status="upcoming" />);

    expect(await screen.findByRole("heading", { name: "Jadwal hari ini" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Hari ini 19 Desember" })).toHaveAttribute(
      "aria-current",
      "date",
    );
    expect(screen.getByRole("link", { name: "Besok 20 Desember" })).toHaveAttribute(
      "href",
      "/jadwal?tanggal=2026-12-20",
    );
    await screen.findByText("La Liga");
    expect(requested).toEqual([null]);
  });

  it("?tanggal memilih hari itu dan meminta datanya", async () => {
    navigation.search = "tanggal=2026-12-21";
    const requested = mockMatches();
    renderWithQuery(<DayList status="upcoming" />);

    expect(await screen.findByRole("heading", { name: "Jadwal Senin, 21 Desember" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Sen 21 Desember" })).toHaveAttribute(
      "aria-current",
      "date",
    );
    // Hari ini tanpa ?tanggal agar URL tetap bersih.
    expect(screen.getByRole("link", { name: "Hari ini 19 Desember" })).toHaveAttribute(
      "href",
      "/jadwal",
    );
    await screen.findByText("La Liga");
    expect(requested).toEqual(["2026-12-21"]);
    expect(scrollToMock).toHaveBeenCalled();
  });

  it("hasil: 8 hari ke belakang; tanggal di luar rentang kembali ke hari ini", async () => {
    navigation.pathname = "/hasil";
    navigation.search = "tanggal=2026-12-25";
    mockMatches();
    renderWithQuery(<DayList status="finished" />);

    expect(await screen.findByRole("heading", { name: "Hasil hari ini" })).toBeVisible();
    const nav = screen.getByRole("navigation", { name: "Pilih tanggal" });
    expect(nav.querySelectorAll("a")).toHaveLength(8);
    expect(screen.getByRole("link", { name: "Kemarin 18 Desember" })).toHaveTextContent("Kemarin");
  });

  it("filter kompetisi: ?liga menyaring daftar dan dipertahankan saat ganti tanggal", async () => {
    navigation.search = "tanggal=2026-12-21&liga=spain-la-liga";
    server.use(
      http.get("*/api/matches", () =>
        HttpResponse.json({
          data: [
            { league, matches: [makeMatch({ id: "1" })] },
            {
              league: { ...league, slug: "italy-serie-a", name: "Serie A", country: "Italy" },
              matches: [makeMatch({ id: "2", title: "Inter vs Milan" }), makeMatch({ id: "3" })],
            },
          ],
          meta,
        }),
      ),
    );
    renderWithQuery(<DayList status="upcoming" />);

    const filter = await screen.findByRole("navigation", { name: "Pilih kompetisi" });
    const chips = within(filter);
    const laLiga = chips.getByRole("link", { name: /^La Liga/ });
    expect(laLiga).toHaveAttribute("aria-current", "true");
    expect(chips.getByRole("link", { name: /^Serie A/ })).toHaveTextContent("Serie A, 2 laga");
    // Chip lain mempertahankan tanggal; "Semua" menghapus filter.
    expect(chips.getByRole("link", { name: /^Serie A/ })).toHaveAttribute(
      "href",
      "/jadwal?tanggal=2026-12-21&liga=italy-serie-a",
    );
    expect(chips.getByRole("link", { name: "Semua" })).toHaveAttribute(
      "href",
      "/jadwal?tanggal=2026-12-21",
    );
    expect(filter).toBeVisible();
    // Strip tanggal mempertahankan filter.
    expect(screen.getByRole("link", { name: "Hari ini 19 Desember" })).toHaveAttribute(
      "href",
      "/jadwal?liga=spain-la-liga",
    );
    // Hanya grup La Liga yang tampil.
    expect(screen.getByRole("heading", { name: "La Liga" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Serie A" })).not.toBeInTheDocument();
  });

  it("filter ke liga yang tidak bermain hari itu: chip tetap ada dan ada jalan keluar", async () => {
    navigation.search = "liga=england-premier-league";
    mockMatches();
    renderWithQuery(<DayList status="upcoming" />);

    expect(await screen.findByRole("link", { name: "England Premier League" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getByText(/Filter aktif: England Premier League/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Lihat semua kompetisi" })).toHaveAttribute(
      "href",
      "/jadwal",
    );
  });
});
