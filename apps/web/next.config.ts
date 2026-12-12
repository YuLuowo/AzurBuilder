import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@azurbuilder/core"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
