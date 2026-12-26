// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TeamBadge } from "@/components/match/TeamBadge";

const team = { name: "Arsenal", code: "ARS", color: null, badge: "https://img.test/ars.png" };

describe("TeamBadge", () => {
  it("menampilkan logo kecil, lalu logo asli, lalu kode tim jika keduanya gagal", () => {
    const { container } = render(<TeamBadge team={team} />);
    const img = () => container.querySelector("img")!;
    expect(img().getAttribute("src")).toContain("/_next/image?url=");
    // Event error gambar tidak bisa dipicu userEvent; fireEvent dipakai khusus untuk ini.
    fireEvent.error(img());
    expect(img()).toHaveAttribute("src", team.badge);
    fireEvent.error(img());
    expect(screen.getByText("ARS")).toBeInTheDocument();
  });

  it("memakai 3 huruf nama jika kode tidak ada", () => {
    render(<TeamBadge team={{ ...team, badge: null, code: null }} />);
    expect(screen.getByText("ARS")).toBeInTheDocument();
  });
});
