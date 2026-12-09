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
  // Security headers on every response. The CSP limits only what can't break
  // Next's inline scripts or Google Analytics: no framing (clickjacking), no
  // plugins, no <base> hijack, and forms post only to this site.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
