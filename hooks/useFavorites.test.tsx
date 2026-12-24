// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAVORITES_KEY } from "@/lib/favorites";
import { useFavorites } from "@/hooks/useFavorites";

const como = { name: "Como", code: "COM", badge: null };

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("useFavorites", () => {
  it("menyimpan ke localStorage dan memberi tahu semua komponen", () => {
    const first = renderHook(() => useFavorites());
    const second = renderHook(() => useFavorites());
    act(() => first.result.current.toggleTeam(como));

    expect(second.result.current.isFavoriteTeam("COMO")).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(FAVORITES_KEY)!)).toEqual({
      leagues: [],
      teams: [como],
    });
  });

  it("mengikuti perubahan dari tab lain", () => {
    const { result } = renderHook(() => useFavorites());
    act(() => {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify({ leagues: [], teams: [como] }));
      window.dispatchEvent(new StorageEvent("storage", { key: FAVORITES_KEY }));
    });
    expect(result.current.isFavoriteTeam("Como")).toBe(true);
  });

  it("isi rusak: diabaikan dan dihapus", () => {
    window.localStorage.setItem(FAVORITES_KEY, "{rusak");
    const { result } = renderHook(() => useFavorites());
    expect(result.current.favorites).toEqual({ leagues: [], teams: [] });
    expect(window.localStorage.getItem(FAVORITES_KEY)).toBeNull();
  });

  it("penyimpanan penuh: tetap berlaku di halaman ini", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("penuh", "QuotaExceededError");
    });
    const { result } = renderHook(() => useFavorites());
    act(() => result.current.toggleTeam(como));
    expect(result.current.isFavoriteTeam("Como")).toBe(true);
    act(() => result.current.toggleTeam(como));
    expect(result.current.isFavoriteTeam("Como")).toBe(false);
  });
});
