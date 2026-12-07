import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native/WASM packages: load from node_modules at runtime instead of bundling.
  serverExternalPackages: ["@electric-sql/pglite", "sharp", "@tensorflow/tfjs", "nsfwjs"],
  // src/db/index.ts reads these at runtime to set up a fresh database.
  outputFileTracingIncludes: {
    "/**": ["./src/db/local/*.sql", "./supabase/migrations/*.sql"],
  },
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
