import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The default bottom-left position covers the mobile bottom tab bar in development.
  devIndicators: { position: "top-left" },
  cacheComponents: true,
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
