import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  poweredByHeader: false,
  // Files the renderer reads at run time, which import tracing cannot see: the print fonts and the
  // compressed Chromium. Only the routes that render get them (keys are route globs).
  // Second guard after src/lib/local-data.ts: nothing local may ship inside a function.
  outputFileTracingExcludes: { "/*": ["./.data/**/*", "./docs/**/*", "./test/**/*", "./poc/**/*"] },
  outputFileTracingIncludes: Object.fromEntries(["/c/*/download", "/c/*/share", "/admin/review/*", "/api/cron/*"].map((r) => [r, ["./public/fonts/*.ttf", "./node_modules/@sparticuz/chromium/bin/**/*"]])),
  // Web font subsets are referenced with a content-hash query (fonts.ts webFontFaceCss), so they can be
  // cached for a year. Guest pages on slow mobile connections then pay for them once.
  async headers() {
    return [
      // HTTPS only from the first visit on. Browsers ignore this over http, so local work is unaffected.
      // No includeSubDomains or preload: the domains are not decided (PO #1).
      { source: "/:path*", headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] },
      { source: "/fonts/web/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
