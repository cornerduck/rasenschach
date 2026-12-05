import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Logo-Upload (max. 1 MB Bild) braucht etwas mehr als die Standardgrenze von 1 MB
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Alte Adressen nach dem Umbau der Navigation (nicht dauerhaft, damit Browser nichts fest merken)
  async redirects() {
    return [
      { source: "/spieltag", destination: "/", permanent: false },
      { source: "/tabelle", destination: "/liga", permanent: false },
      { source: "/tabelle/:code", destination: "/liga/:code", permanent: false },
      { source: "/archiv", destination: "/saison#archiv", permanent: false },
    ];
  },
};

export default nextConfig;
