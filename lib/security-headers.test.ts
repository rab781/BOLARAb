import { describe, expect, it } from "vitest";

import { buildCsp, buildSecurityHeaders, parseHostList } from "@/lib/security-headers";

const base = {
  embedHosts: ["football77.org"],
  imageHosts: ["img.sportsrc.org"],
  mode: "report-only" as const,
  isDev: false,
};

describe("buildCsp", () => {
  it("membatasi frame-src dan img-src ke host allowlist", () => {
    const csp = buildCsp(base);
    expect(csp).toContain("frame-src https://football77.org https://*.football77.org");
    expect(csp).toContain("img-src 'self' data: blob: https://img.sportsrc.org");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("upgrade-insecure-requests hanya saat ditegakkan", () => {
    expect(buildCsp({ ...base, mode: "enforce" })).toContain("upgrade-insecure-requests");
    expect(buildCsp(base)).not.toContain("upgrade-insecure-requests");
  });

  it("dev mengizinkan unsafe-eval dan tanpa upgrade-insecure-requests", () => {
    const csp = buildCsp({ ...base, mode: "enforce", isDev: true });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("allowlist kosong (lokal) → semua https", () => {
    expect(buildCsp({ ...base, embedHosts: [] })).toContain("frame-src https:;");
  });
});

describe("buildSecurityHeaders", () => {
  const byKey = (headers: { key: string; value: string }[]) =>
    Object.fromEntries(headers.map((h) => [h.key, h.value]));

  it("mode report-only memakai header Report-Only; enforce memakai header asli", () => {
    expect(byKey(buildSecurityHeaders(base))).toHaveProperty("Content-Security-Policy-Report-Only");
    expect(byKey(buildSecurityHeaders({ ...base, mode: "enforce" }))).toHaveProperty(
      "Content-Security-Policy",
    );
  });

  it("Referrer-Policy bukan no-referrer dan situs tidak boleh di-iframe", () => {
    const headers = byKey(buildSecurityHeaders(base));
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Permissions-Policy"]).toContain('fullscreen=(self "https://football77.org")');
  });
});

describe("parseHostList", () => {
  it("membuang spasi, huruf besar, dan nilai yang bukan host", () => {
    expect(parseHostList(" Football77.org, ,bad host;,img.sportsrc.org")).toEqual([
      "football77.org",
      "img.sportsrc.org",
    ]);
  });
});
