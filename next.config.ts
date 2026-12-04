import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Security checklist (ARCHITECTURE.md §9): no browser source maps in production.
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
};

export default nextConfig;
