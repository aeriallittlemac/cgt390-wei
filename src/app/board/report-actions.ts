"use server";

import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { posts, reports } from "@/db/schema";
import { posterIdentity } from "@/lib/board/identity";
import { findPost, holdImage, queueForReview, refreshBoard } from "@/lib/moderation/posts";
import { REPORT_REASONS, type ReportReason } from "@/lib/moderation/reasons";

const MAX_REPORTS_PER_HOUR = 20;
/** Open reports from different people before an image is hidden pending review. */
const HIDE_IMAGE_AFTER = 3;

export async function reportPost(
  no: number,
  reason: ReportReason,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isSafeInteger(no) || no <= 0) return { ok: false, error: "Invalid post." };
  if (!(reason in REPORT_REASONS)) return { ok: false, error: "Pick a reason." };

  const post = await findPost(no);
  if (!post || post.deletedAt) return { ok: false, error: "That post doesn't exist." };

  const { posterHash } = await posterIdentity();
  const db = await getDb();

  const [{ n } = { n: 0 }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(reports)
    .where(and(eq(reports.reporterHash, posterHash), gt(reports.createdAt, new Date(Date.now() - 3_600_000))));
  if (n >= MAX_REPORTS_PER_HOUR) return { ok: false, error: "You've sent a lot of reports. Try again later." };

  const inserted = await db
    .insert(reports)
    .values({ postId: post.id, reason, reporterHash: posterHash })
    .onConflictDoNothing()
    .returning({ id: reports.id });
  // Already reported by this person: say thanks, change nothing.
  if (inserted.length === 0) return { ok: true };

  await db.update(posts).set({ reportCount: sql`${posts.reportCount} + 1` }).where(eq(posts.id, post.id));
  await queueForReview(post.id);

  const [{ open } = { open: 0 }] = await db
    .select({ open: sql<number>`count(*)::int` })
    .from(reports)
    .where(and(eq(reports.postId, post.id), isNull(reports.resolvedAt)));

  // Possible illegal content, or enough independent reports: hide the image
  // now. An admin can approve it back from the review queue.
  if (post.hasImage && (reason === "illegal" || open >= HIDE_IMAGE_AFTER)) {
    await holdImage(post);
  }

  refreshBoard(post.boardSlug);
  return { ok: true };
}
