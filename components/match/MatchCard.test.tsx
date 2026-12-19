// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MatchCard } from "@/components/match/MatchCard";
import { makeMatch } from "@/tests/factories/match";

const NOW = Date.parse("2026-12-09T12:00:00Z");

describe("MatchCard", () => {
  it("laga live: badge live dengan menit, skor, dan tombol Tonton", () => {
    render(<MatchCard match={makeMatch({ id: "abc" })} now={NOW} />);
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("67'")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /tonton arsenal melawan chelsea/i })).toHaveAttribute(
      "href",
      "/match/abc",
    );
  });

  it("belum mulai: jam kick-off WIB, countdown jika < 1 jam, tanpa skor", () => {
    render(
      <MatchCard
        match={makeMatch({
          status: "notstarted",
          statusText: null,
          kickoff: "2026-12-09T12:45:00Z",
          score: { home: null, away: null },
        })}
        now={NOW}
      />,
    );
    expect(screen.getByText("19:45")).toBeInTheDocument();
    expect(screen.getByText("mulai 45m lagi")).toBeInTheDocument();
    expect(screen.queryByText("–")).not.toBeInTheDocument();
  });

  it("belum mulai > 1 jam: tanpa countdown", () => {
    render(
      <MatchCard
        match={makeMatch({ status: "notstarted", kickoff: "2026-12-09T15:00:00Z" })}
        now={NOW}
      />,
    );
    expect(screen.queryByText(/lagi$/)).not.toBeInTheDocument();
  });

  it("selesai: label Selesai, skor tampil, tombol Tonton disembunyikan", () => {
    render(<MatchCard match={makeMatch({ status: "finished", statusText: "FT" })} now={NOW} />);
    expect(screen.getByText("Selesai")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /tonton/i })).not.toBeInTheDocument();
  });

  it("laga terkunci: tidak bisa ditonton", () => {
    render(<MatchCard match={makeMatch({ isLocked: true })} now={NOW} />);
    expect(screen.queryByRole("link", { name: /tonton/i })).not.toBeInTheDocument();
    expect(screen.getByText("Tidak tersedia")).toBeInTheDocument();
  });

  it("badge tim jatuh ke kode tim jika tidak ada logo", () => {
    render(<MatchCard match={makeMatch()} now={NOW} />);
    expect(screen.getByText("ARS")).toBeInTheDocument();
    expect(screen.getByText("CHE")).toBeInTheDocument();
  });
});
