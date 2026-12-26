import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { THEME_COLOR } from "@/lib/site";
import manifest from "@/app/manifest";

/** Lebar dan tinggi dari header IHDR berkas PNG. */
function pngSize(path: string): string {
  const file = readFileSync(join(process.cwd(), "public", path));
  expect(file.subarray(1, 4).toString()).toBe("PNG");
  return `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;
}

describe("manifest", () => {
  const { icons = [] } = manifest();

  it("setiap ikon ada dan ukurannya sesuai", () => {
    for (const icon of icons) expect(pngSize(icon.src)).toBe(icon.sizes);
  });

  it("memenuhi syarat pemasangan: ikon 192 dan 512, plus maskable", () => {
    expect(icons.filter((icon) => icon.purpose === "any").map((icon) => icon.sizes)).toEqual([
      "192x192",
      "512x512",
    ]);
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  });

  it("warna tema sama dengan latar aplikasi", () => {
    const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toContain(`--color-bg: ${THEME_COLOR};`);
  });
});
