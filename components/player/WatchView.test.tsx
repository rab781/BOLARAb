// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LeagueGroup, MatchDetail } from "@/lib/types";
import { WatchView } from "@/components/player/WatchView";
import { makeMatch, makeMatchDetail, makeSource } from "@/tests/factories/match";
import { server } from "@/tests/msw/server";
import { renderWithQuery } from "@/tests/render";

const meta = { cachedAt: "2026-12-09T12:00:00Z", stale: false, quotaLow: false };
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

function mockApi(detail: MatchDetail | Response, live: LeagueGroup[] = []) {
  server.use(
    http.get("*/api/match/:id", () =>
      detail instanceof Response ? detail : HttpResponse.json({ data: detail, meta }),
    ),
    http.get("*/api/matches", () => HttpResponse.json({ data: live, meta })),
  );
}

beforeEach(() => window.localStorage.clear());

describe("WatchView", () => {
  it("mengingat penyedia terakhir untuk laga berikutnya, walau nomornya berbeda", async () => {
    const lola = makeSource({ id: "a", label: "Stream 1", provider: "lola" });
    const ppv = makeSource({ id: "b", label: "Stream 2", provider: "PPV" });
    const capo = makeSource({ id: "c", label: "Stream 3", provider: "capo" });
    const detail = { kickoff: inMinutes(-30), sourcesExpireAt: inMinutes(5) };

    mockApi(makeMatchDetail({ ...detail, sources: [lola, ppv, capo] }));
    const first = renderWithQuery(<WatchView id="1001" />);
    await userEvent.click(await screen.findByRole("button", { name: /stream 3/i }));
    first.unmount();

    mockApi(
      makeMatchDetail({ ...detail, sources: [lola, { ...capo, id: "d", label: "Stream 2" }] }),
    );
    const second = renderWithQuery(<WatchView id="1002" />);
    expect(await screen.findByTitle("Stream Stream 2")).toBeInTheDocument();
    second.unmount();

    // Penyedia pilihan tidak ada di laga ini: kembali ke sumber bawaan.
    mockApi(makeMatchDetail({ ...detail, sources: [lola, ppv] }));
    renderWithQuery(<WatchView id="1003" />);
    expect(await screen.findByTitle("Stream Stream 1")).toBeInTheDocument();
  });

  it("memutar sumber HD pertama dan bisa pindah ke sumber lain", async () => {
    mockApi(
      makeMatchDetail({
        kickoff: inMinutes(-30),
        sourcesExpireAt: inMinutes(5),
        sources: [
          makeSource({ id: "a", label: "Stream 1", hd: false, embedUrl: "https://embed.test/a" }),
          makeSource({ id: "b", label: "Stream 2", hd: true, embedUrl: "https://embed.test/b" }),
        ],
      }),
    );
    renderWithQuery(<WatchView id="1001" />);

    const frame = await screen.findByTitle("Stream Stream 2");
    expect(frame).toHaveAttribute("src", "https://embed.test/b");
    expect(screen.getByText("Iklan di dalam player berasal dari penyedia stream.")).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: /coba sumber lain/i }));
    expect(screen.getByTitle("Stream Stream 1")).toHaveAttribute("src", "https://embed.test/a");
    expect(screen.getByRole("button", { name: /stream 1/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("panel laga live lain: tanpa laga yang sedang dibuka dan liga terkunci", async () => {
    const league = makeMatchDetail().league;
    mockApi(makeMatchDetail({ kickoff: inMinutes(-60), sourcesExpireAt: inMinutes(5) }), [
      {
        league,
        matches: [
          makeMatch({ id: "1001" }),
          makeMatch({ id: "1002", home: { ...makeMatch().home, name: "Everton" } }),
        ],
      },
      {
        league: { ...league, slug: "indonesia-liga-1", name: "Liga 1", isLocked: true },
        matches: [makeMatch({ id: "1003" })],
      },
    ]);
    renderWithQuery(<WatchView id="1001" />);

    const panel = await screen.findByRole("region", { name: "Laga live lain" });
    expect(
      await within(panel).findByRole("link", { name: "Tonton Everton melawan Chelsea" }),
    ).toHaveAttribute("href", "/match/1002");
    expect(within(panel).getAllByRole("article")).toHaveLength(1);
  });

  it("mode teater: iframe tidak dipasang ulang dan diingat untuk laga berikutnya", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    mockApi(makeMatchDetail({ sourcesExpireAt: inMinutes(5) }));
    const first = renderWithQuery(<WatchView id="1001" />);
    const frame = await screen.findByTitle("Stream Stream 1");

    await userEvent.click(screen.getByRole("button", { name: "Mode teater" }));
    expect(screen.getByRole("button", { name: "Keluar dari mode teater" })).toBeInTheDocument();
    expect(screen.getByTitle("Stream Stream 1")).toBe(frame);
    first.unmount();

    renderWithQuery(<WatchView id="1002" />);
    await userEvent.click(await screen.findByRole("button", { name: "Keluar dari mode teater" }));
    expect(screen.getByRole("button", { name: "Mode teater" })).toBeInTheDocument();
  });

  it("menampilkan info laga tanpa baris kosong", async () => {
    mockApi(makeMatchDetail({ referee: null, sourcesExpireAt: inMinutes(5) }));
    renderWithQuery(<WatchView id="1001" />);
    expect(await screen.findByText("Emirates Stadium, London")).toBeInTheDocument();
    expect(screen.getByText("Mikel Arteta")).toBeInTheDocument();
    expect(screen.queryByText("Wasit")).not.toBeInTheDocument();
  });

  it("skor header diambil dari daftar live", async () => {
    mockApi(makeMatchDetail({ kickoff: inMinutes(-60), sourcesExpireAt: inMinutes(5) }), [
      {
        league: makeMatchDetail().league,
        matches: [makeMatch({ id: "1001", score: { home: 3, away: 1 }, statusText: "80'" })],
      },
    ]);
    renderWithQuery(<WatchView id="1001" />);
    expect(await screen.findByLabelText("Skor 3 - 1")).toBeInTheDocument();
    expect(screen.getByText("80'")).toBeInTheDocument();
  });

  it("belum ada sumber: countdown kick-off", async () => {
    mockApi(
      makeMatchDetail({
        status: "notstarted",
        statusText: null,
        kickoff: inMinutes(90),
        sources: [],
        sourcesExpireAt: null,
      }),
    );
    renderWithQuery(<WatchView id="1001" />);
    expect(await screen.findByText("Kick-off dalam")).toBeInTheDocument();
    expect(screen.getByText("Stream biasanya muncul menjelang kick-off.")).toBeInTheDocument();
    expect(screen.queryByTitle(/stream/i)).not.toBeInTheDocument();
  });

  it("laga terkunci: pesan tidak tersedia di paket gratis", async () => {
    mockApi(
      HttpResponse.json(
        { error: { code: "MATCH_LOCKED", message: "x", retryable: false } },
        { status: 404 },
      ),
    );
    renderWithQuery(<WatchView id="1001" />);
    expect(await screen.findByText("Laga ini tidak tersedia di paket gratis")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kembali ke daftar laga" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("error server: tombol coba lagi", async () => {
    mockApi(
      HttpResponse.json(
        { error: { code: "UPSTREAM_ERROR", message: "Penyedia data sedang bermasalah" } },
        { status: 502 },
      ),
    );
    renderWithQuery(<WatchView id="1001" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Penyedia data sedang bermasalah");
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
  });
});
