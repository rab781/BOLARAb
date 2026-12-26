// CSP & header keamanan (security-policies.md §5, task.md T3.7). Dipakai next.config.ts.
//
// Tanpa nonce: nonce mewajibkan setiap halaman dirender per request, sehingga kerangka statis
// (cacheComponents/PPR) hilang. Script inline Next diizinkan dengan 'unsafe-inline'; risikonya
// kecil karena tidak ada HTML dari pengguna dan dangerouslySetInnerHTML dilarang lint.

export type CspMode = "report-only" | "enforce";

type SecurityHeaderOptions = {
  embedHosts: string[];
  imageHosts: string[];
  mode: CspMode;
  isDev: boolean;
};

export function parseHostList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter((host) => /^[a-z0-9.-]+$/.test(host));
}

/** "a.com" → "https://a.com https://*.a.com". Daftar kosong (lokal) → semua https. */
function httpsSources(hosts: string[]): string {
  if (hosts.length === 0) return "https:";
  return hosts.flatMap((host) => [`https://${host}`, `https://*.${host}`]).join(" ");
}

export function buildCsp({ embedHosts, imageHosts, isDev, mode }: SecurityHeaderOptions): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${httpsSources(imageHosts)}`,
    `frame-src ${httpsSources(embedHosts)}`,
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Browser mengabaikannya di mode report-only dan mencatat error di console.
    ...(isDev || mode === "report-only" ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function buildSecurityHeaders(options: SecurityHeaderOptions) {
  const fullscreenOrigins = options.embedHosts.map((host) => `"https://${host}"`).join(" ");
  return [
    {
      key:
        options.mode === "enforce"
          ? "Content-Security-Policy"
          : "Content-Security-Policy-Report-Only",
      value: buildCsp(options),
    },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Jangan "no-referrer": penyedia stream memeriksa Referer (design.md §3.2).
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: `camera=(), microphone=(), geolocation=(), payment=(), fullscreen=(self${
        fullscreenOrigins ? ` ${fullscreenOrigins}` : " *"
      })`,
    },
    { key: "X-Frame-Options", value: "DENY" },
  ];
}
