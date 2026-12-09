import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://cgt390-wei.vercel.app";

/**
 * Crawlers may read the boards, threads, search, and rules. Private and
 * account pages also send noindex in their own metadata (robots.txt only asks
 * crawlers not to fetch; noindex is what keeps a page out of results).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/me", "/login", "/signup", "/api/", "/media/"],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
