import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native/WASM packages: load from node_modules at runtime instead of bundling.
  serverExternalPackages: ["@electric-sql/pglite", "sharp"],
  experimental: {
    serverActions: {
      // 4 MB image + form fields + multipart overhead.
      bodySizeLimit: "5mb",
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
