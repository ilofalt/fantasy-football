const isDev = process.env.NODE_ENV === "development";

/** @type {import('next').NextConfig} */
const nextConfig = isDev
  ? {
      // NEXT_DIST_DIR lets a second dev server (npm run beta:shots) run beside your own.
      // Its screenshots leave out Next's dev badge.
      ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR, devIndicators: false } : {}),
      // Rewrites can't be used with a static export, so dev skips the export
      // and proxies /api/* to the local auth server (`npm run auth:local`).
      async rewrites() {
        return [{ source: "/api/:path*", destination: `http://localhost:${process.env.AUTH_PORT ?? 8787}/api/:path*` }];
      },
    }
  : {
      output: "export",
      // Which build this is, in the page and in /version.json: an open page that sees another one updates itself
      // (AppUpdate.tsx). Empty outside the deploy, which turns that off.
      env: { NEXT_PUBLIC_BUILD: process.env.GITHUB_SHA ?? "" },
    };

export default nextConfig;
