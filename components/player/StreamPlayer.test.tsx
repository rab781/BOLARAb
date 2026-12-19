// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { isSourceExpired, StreamPlayer } from "@/components/player/StreamPlayer";
import { makeSource } from "@/tests/factories/match";

const future = () => new Date(Date.now() + 5 * 60_000).toISOString();

describe("StreamPlayer", () => {
  it("iframe stream tidak memiliki atribut sandbox dan mengizinkan fullscreen", () => {
    render(<StreamPlayer source={makeSource()} expiresAt={future()} onExpired={() => {}} />);
    const frame = screen.getByTitle(/stream/i);
    expect(frame).not.toHaveAttribute("sandbox");
    expect(frame).not.toHaveAttribute("referrerpolicy");
    expect(frame).toHaveAttribute("allow", expect.stringContaining("fullscreen"));
    expect(frame).toHaveAttribute("allowfullscreen");
  });

  it("memasang embedUrl dan menampilkan status memuat", () => {
    const source = makeSource();
    render(<StreamPlayer source={source} expiresAt={future()} onExpired={() => {}} />);
    expect(screen.getByTitle(/stream/i)).toHaveAttribute("src", source.embedUrl);
    expect(screen.getByRole("status")).toHaveTextContent("Memuat Stream 1");
  });

  it("mengosongkan iframe saat dilepas (halaman disembunyikan tidak boleh tetap bersuara)", () => {
    const { unmount } = render(
      <StreamPlayer source={makeSource()} expiresAt={future()} onExpired={() => {}} />,
    );
    const frame = screen.getByTitle(/stream/i);
    unmount();
    expect(frame).toHaveAttribute("src", "about:blank");
  });

  it("link kedaluwarsa: minta link baru dan tidak memasang yang lama", () => {
    const onExpired = vi.fn();
    const expired = new Date(Date.now() - 1000).toISOString();
    render(<StreamPlayer source={makeSource()} expiresAt={expired} onExpired={onExpired} />);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(screen.getByTitle(/stream/i)).not.toHaveAttribute("src");
  });
});

describe("isSourceExpired", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");

  it("true jika sisa waktu buka < 60 detik", () => {
    expect(isSourceExpired("2026-12-09T12:00:59Z", now)).toBe(true);
    expect(isSourceExpired("2026-12-09T12:02:00Z", now)).toBe(false);
    expect(isSourceExpired(null, now)).toBe(false);
  });
});
