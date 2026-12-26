import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { THEME_COLOR, THEME_COLOR_LIGHT } from "@/lib/site";
import { THEME_KEY } from "@/lib/theme";

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

function readPalette(opening: string): Record<string, string> {
  const start = css.indexOf(opening);
  expect(start, opening).toBeGreaterThan(-1);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--color-(\w+): (#[0-9a-f]{6});/g)].map((match) => [match[1], match[2]]),
  );
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const dark = readPalette("@theme {");
const light = readPalette('html[data-theme="light"] {');

describe("tema", () => {
  it("palet terang mengganti semua warna palet gelap", () => {
    expect(Object.keys(light).sort()).toEqual(Object.keys(dark).sort());
  });

  it.each([
    ["gelap", dark],
    ["terang", light],
  ])("teks di tema %s berkontras minimal 4,5:1 (design.md §7)", (_name, palette) => {
    for (const background of ["bg", "surface"]) {
      for (const text of ["fg", "muted", "accent", "live"]) {
        const ratio = contrast(palette[text]!, palette[background]!);
        expect(ratio, `${text} di atas ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("warna bilah browser sama dengan latar", () => {
    expect(dark.bg).toBe(THEME_COLOR);
    expect(light.bg).toBe(THEME_COLOR_LIGHT);
  });

  it("public/theme.js memakai kunci penyimpanan yang sama", () => {
    const script = readFileSync(join(process.cwd(), "public/theme.js"), "utf8");
    expect(script).toContain(`"${THEME_KEY}"`);
  });
});
