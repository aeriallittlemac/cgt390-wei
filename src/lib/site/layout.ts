import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { siteSettings } from "@/db/schema";
import { cleanLayout, DEFAULT_LAYOUT, type Layout } from "@/components/game/layout";

export const LAYOUT_TAG = "site-layout";

// Read from the DB once and reused across requests until saveLayout invalidates the tag,
// so ordinary page loads don't pay a database round trip for it.
const loadLayout = unstable_cache(
  async (): Promise<Layout> => {
    const db = await getDb();
    const [row] = await db.select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, "layout"));
    return row ? cleanLayout(row.value) : DEFAULT_LAYOUT;
  },
  ["site-layout"],
  { tags: [LAYOUT_TAG], revalidate: 3600 },
);

/** The saved character layout (defaults if none is saved or the DB can't be read). */
export const getLayout = cache(async (): Promise<Layout> => {
  try {
    return await loadLayout();
  } catch {
    return DEFAULT_LAYOUT;
  }
});
