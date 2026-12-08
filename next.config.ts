import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  images: {
    // Player faces, crests and flags from EA FC and Wikimedia, resized and cached by the image optimiser.
    remotePatterns: [
      { protocol: "https", hostname: "ratings-images-prod.pulse.ea.com" },
      { protocol: "https", hostname: "drop-assets.ea.com" },
      { protocol: "https", hostname: "commons.wikimedia.org" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "thumb.wikimedia.org" },
      { protocol: "https", hostname: "media.api-sports.io" },
    ],
    minimumCacheTTL: 2678400, // 31 days: these images almost never change
  },
  partialPrefetching: true,
  async headers() {
    return [
      {
        // The service worker must never be cached, so updates reach phones straight away.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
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
