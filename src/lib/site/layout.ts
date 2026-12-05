import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { siteSettings } from "@/db/schema";
import { cleanLayout, DEFAULT_LAYOUT, type Layout } from "@/components/game/layout";

/** The saved character layout (defaults if none is saved or the DB can't be read). */
export const getLayout = cache(async (): Promise<Layout> => {
  try {
    const db = await getDb();
    const [row] = await db.select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, "layout"));
    return row ? cleanLayout(row.value) : DEFAULT_LAYOUT;
  } catch {
    return DEFAULT_LAYOUT;
  }
});
