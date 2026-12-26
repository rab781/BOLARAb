import type { NextConfig } from "next";

import { buildImageConfig } from "./lib/image-config";
import { buildPreloadHeaders } from "./lib/preload-headers";
import { buildSecurityHeaders, type CspMode, parseHostList } from "./lib/security-headers";

// CSP mulai sebagai Report-Only selama 1 minggu, lalu set CSP_MODE=enforce (security-policies.md §5).
const cspMode: CspMode = process.env.CSP_MODE === "enforce" ? "enforce" : "report-only";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: buildImageConfig(parseHostList(process.env.IMAGE_HOSTS)),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      ...buildPreloadHeaders(),
      {
        source: "/(.*)",
        headers: buildSecurityHeaders({
          embedHosts: parseHostList(process.env.EMBED_HOSTS),
          imageHosts: parseHostList(process.env.IMAGE_HOSTS),
          mode: cspMode,
          isDev: process.env.NODE_ENV === "development",
        }),
      },
    ];
  },
};

export default nextConfig;
