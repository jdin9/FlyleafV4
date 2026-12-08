import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // pdfkit reads its own font data from disk, so it's loaded as a normal Node package.
  serverExternalPackages: ["pdfkit"],
  // The cover fonts are read from disk when making print files; ship them with that route.
  outputFileTracingIncludes: {
    "/api/print": ["./assets/fonts/**/*", "./node_modules/pdfkit/js/data/**/*"],
  },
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
