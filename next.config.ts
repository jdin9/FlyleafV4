import type { NextConfig } from "next";

const PRINT_FILES = ["./assets/fonts/**/*", "./node_modules/pdfkit/js/data/**/*"];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // pdfkit reads its own font data from disk, so it's loaded as a normal Node package.
  serverExternalPackages: ["pdfkit"],
  // The cover fonts are read from disk when making print files; ship them with those routes.
  outputFileTracingIncludes: {
    "/api/print": PRINT_FILES,
    "/api/checkout": PRINT_FILES,
    "/api/orders/[id]/file": PRINT_FILES,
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
