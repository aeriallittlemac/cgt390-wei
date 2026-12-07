"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { LAYOUT_TAG } from "@/lib/site/layout";
import { getDb } from "@/db";
import { siteSettings } from "@/db/schema";
import { getViewer } from "@/lib/auth/session";
import { cleanLayout } from "@/components/game/layout";

export async function saveLayout(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return { ok: false, error: "Only admins can change the layout." };
  const value = cleanLayout(raw);
  const db = await getDb();
  await db
    .insert(siteSettings)
    .values({ key: "layout", value, updatedBy: viewer.id })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date(), updatedBy: viewer.id } });
  revalidateTag(LAYOUT_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
}
