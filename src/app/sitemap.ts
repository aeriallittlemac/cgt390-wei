import type { MetadataRoute } from "next";
import { desc, eq, and, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { boards, posts, threads } from "@/db/schema";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://cgt390-wei.vercel.app";

// Built per request (the database isn't reachable at build time). Only crawlers fetch it.
export const dynamic = "force-dynamic";

/** Static pages, every board and its archive, and the 500 most recently bumped threads. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const statics: MetadataRoute.Sitemap = ["", "/search", "/ask", "/rules"].map((p) => ({
    url: `${SITE}${p}`,
    changeFrequency: "daily",
  }));
  try {
    const db = await getDb();
    const [boardRows, threadRows] = await Promise.all([
      db.select({ slug: boards.slug }).from(boards),
      db
        .select({ slug: boards.slug, no: posts.id, bumped: threads.lastBumpedAt })
        .from(threads)
        .innerJoin(posts, and(eq(posts.threadId, threads.id), eq(posts.isOp, true)))
        .innerJoin(boards, eq(boards.id, threads.boardId))
        .where(isNull(posts.deletedAt))
        .orderBy(desc(threads.lastBumpedAt))
        .limit(500),
    ]);
    return [
      ...statics,
      ...boardRows.flatMap((b) => [
        { url: `${SITE}/board/${b.slug}`, changeFrequency: "hourly" as const },
        { url: `${SITE}/board/${b.slug}/archive`, changeFrequency: "daily" as const },
      ]),
      ...threadRows.map((t) => ({ url: `${SITE}/board/${t.slug}/thread/${t.no}`, lastModified: t.bumped })),
    ];
  } catch (e) {
    console.error("[sitemap] couldn't list threads", e);
    return statics;
  }
}
