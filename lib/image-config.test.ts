import { describe, expect, it } from "vitest";

import { buildImageConfig } from "@/lib/image-config";

describe("buildImageConfig", () => {
  it("hanya mengizinkan host allowlist lewat https, tanpa mengikuti redirect", () => {
    const config = buildImageConfig(["img.sportsrc.org"]);
    expect(config.unoptimized).toBe(false);
    expect(config.remotePatterns).toEqual([
      { protocol: "https", hostname: "img.sportsrc.org" },
      { protocol: "https", hostname: "**.img.sportsrc.org" },
    ]);
    expect(config.maximumRedirects).toBe(0);
  });

  it("tanpa allowlist (lokal) logo tidak lewat pengecil gambar", () => {
    expect(buildImageConfig([])).toMatchObject({ unoptimized: true, remotePatterns: [] });
  });
});
