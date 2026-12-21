// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  preferredSourceId,
  readPreferredProvider,
  savePreferredProvider,
} from "@/lib/preferred-source";
import { makeSource } from "@/tests/factories/match";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("preferredSourceId", () => {
  it("mencocokkan penyedia walau nomor streamnya berbeda", () => {
    const sources = [
      makeSource({ id: "s1", label: "Stream 1", provider: "lola" }),
      makeSource({ id: "s2", label: "Stream 2", provider: "capo" }),
    ];
    expect(preferredSourceId(sources, "capo")).toBe("s2");
    expect(preferredSourceId(sources, "PPV")).toBeNull();
    expect(preferredSourceId(sources, null)).toBeNull();
  });
});

describe("penyimpanan", () => {
  it("menyimpan lalu membaca pilihan", () => {
    expect(readPreferredProvider()).toBeNull();
    savePreferredProvider("capo");
    expect(readPreferredProvider()).toBe("capo");
  });

  it("localStorage diblokir: tidak melempar error", () => {
    const blocked = () => {
      throw new DOMException("diblokir", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    expect(readPreferredProvider()).toBeNull();
    expect(() => savePreferredProvider("capo")).not.toThrow();
  });
});
