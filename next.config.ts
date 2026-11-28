import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // `ws` keeps a long-lived socket to the TV, so it must stay a plain Node dependency.
  serverExternalPackages: ["ws"],
  // Lets phones / tablets on the LAN load the dev server (`next dev` listens on 0.0.0.0).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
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
