import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  /* next/image serves each file as it is, with no resizing, as the main site
     does. Resizing runs inside the server process and ran its 512 MB Render
     instance out of memory. This also turns the /_next/image endpoint off
     (it answers 404), so nothing outside can ask the server to resize
     either, and the signed media links can be shown without being proxied. */
  images: {
    unoptimized: true,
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
