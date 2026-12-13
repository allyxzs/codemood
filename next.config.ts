import type { NextConfig } from "next";
// Default: full Next.js server (API routes + optional OAuth).
// STATIC_EXPORT=1: HTML export for GitHub Pages under /codemood, where the
// demo and public-repository import run entirely in the browser and OAuth
// is unavailable. scripts/build-static.mjs drives that build.
const staticExport = process.env.STATIC_EXPORT === "1";
const config: NextConfig = {
  poweredByHeader: false,
  ...(staticExport
    ? {
        output: "export" as const,
        basePath: process.env.NEXT_PUBLIC_BASE_PATH || "/codemood",
        trailingSlash: true,
      }
    : {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                {
                  key: "Referrer-Policy",
                  value: "strict-origin-when-cross-origin",
                },
                { key: "X-Frame-Options", value: "DENY" },
              ],
            },
          ];
        },
      }),
};
export default config;
