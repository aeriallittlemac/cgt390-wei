import "server-only";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { boards, posts, reports, threads } from "@/db/schema";
import { holdPublic, isHeldRef, publishHeld } from "@/lib/board/storage";
import { screenText, worse, type Screening } from "./screen";

// Internal moderation operations. NOT a "use server" file: nothing here is
// callable from the browser. Admin checks happen in src/app/board/mod-actions.ts.

export async function findPost(no: number) {
  const db = await getDb();
  const [row] = await db
    .select({
      id: posts.id,
      threadId: posts.threadId,
      isOp: posts.isOp,
      subject: threads.subject,
      body: posts.body,
      hasImage: sql<boolean>`${posts.attachmentUrl} is not null`,
      attachmentUrl: posts.attachmentUrl,
      attachmentThumbUrl: posts.attachmentThumbUrl,
      imageStatus: posts.imageStatus,
      imageSha256: posts.imageSha256,
      imageDhash: posts.imageDhash,
      aiVerdict: posts.aiVerdict,
      deletedAt: posts.deletedAt,
      deletedBy: posts.deletedBy,
      boardSlug: boards.slug,
    })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .innerJoin(threads, eq(threads.id, posts.threadId))
    .where(eq(posts.id, no))
    .limit(1);
  return row ?? null;
}
export type ModPost = NonNullable<Awaited<ReturnType<typeof findPost>>>;

export function refreshBoard(boardSlug: string) {
  revalidatePath("/");
  revalidatePath(`/board/${boardSlug}`, "layout");
  revalidatePath("/admin");
}

/** Soft delete. `by` null means the AI filter removed it. */
export async function softDelete(post: ModPost, by: string | null) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const changed = await tx
      .update(posts)
      .set({ deletedAt: new Date(), deletedBy: by })
      .where(and(eq(posts.id, post.id), isNull(posts.deletedAt)))
      .returning({ id: posts.id });
    if (changed.length > 0 && !post.isOp) {
      await tx
        .update(threads)
        .set({
          replyCount: sql`greatest(${threads.replyCount} - 1, 0)`,
          imageCount: sql`greatest(${threads.imageCount} - ${post.hasImage ? 1 : 0}, 0)`,
        })
        .where(eq(threads.id, post.threadId));
    }
  });
}

export async function undelete(post: ModPost) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const changed = await tx
      .update(posts)
      .set({ deletedAt: null, deletedBy: null })
      .where(and(eq(posts.id, post.id), isNotNull(posts.deletedAt)))
      .returning({ id: posts.id });
    if (changed.length > 0 && !post.isOp) {
      await tx
        .update(threads)
        .set({
          replyCount: sql`${threads.replyCount} + 1`,
          imageCount: sql`${threads.imageCount} + ${post.hasImage ? 1 : 0}`,
        })
        .where(eq(threads.id, post.threadId));
    }
  });
}

/** Close the review: resolve open reports and take the post out of the queue. */
export async function markReviewed(postId: number, by: string) {
  const db = await getDb();
  const now = new Date();
  await db.update(posts).set({ reviewedAt: now, reviewedBy: by }).where(eq(posts.id, postId));
  await db
    .update(reports)
    .set({ resolvedAt: now })
    .where(and(eq(reports.postId, postId), isNull(reports.resolvedAt)));
}

/** Put a post into the review queue (or back into it after a past review). */
export async function queueForReview(postId: number) {
  const db = await getDb();
  await db
    .update(posts)
    .set({ flaggedAt: sql`coalesce(${posts.flaggedAt}, now())`, reviewedAt: null, reviewedBy: null })
    .where(eq(posts.id, postId));
}

/** Take a published image down into private storage, pending review. */
export async function holdImage(post: ModPost): Promise<boolean> {
  if (!post.attachmentUrl || !post.attachmentThumbUrl) return false;
  if (post.imageStatus === "held" || isHeldRef(post.attachmentUrl)) return true;
  const [full, thumb] = await Promise.all([
    holdPublic(post.attachmentUrl),
    holdPublic(post.attachmentThumbUrl),
  ]);
  const db = await getDb();
  await db
    .update(posts)
    .set({
      imageStatus: "held",
      // If a file couldn't be moved, keep hiding it anyway; the old URL stays as-is.
      attachmentUrl: full ?? post.attachmentUrl,
      attachmentThumbUrl: thumb ?? post.attachmentThumbUrl,
    })
    .where(eq(posts.id, post.id));
  return true;
}

/** Approve a held image: move it to public storage and show it. */
export async function releaseImage(post: ModPost): Promise<boolean> {
  if (post.imageStatus !== "held" || !post.attachmentUrl || !post.attachmentThumbUrl) return false;
  const full = isHeldRef(post.attachmentUrl) ? await publishHeld(post.attachmentUrl) : post.attachmentUrl;
  const thumb = isHeldRef(post.attachmentThumbUrl)
    ? await publishHeld(post.attachmentThumbUrl)
    : post.attachmentThumbUrl;
  if (!full || !thumb) return false;
  const db = await getDb();
  await db
    .update(posts)
    .set({ imageStatus: "ok", attachmentUrl: full, attachmentThumbUrl: thumb })
    .where(eq(posts.id, post.id));
  return true;
}

export async function saveScreening(postId: number, s: Screening) {
  const db = await getDb();
  await db
    .update(posts)
    .set({ aiVerdict: s.verdict, aiCategory: s.category, aiReason: s.reason || null, aiCheckedAt: new Date() })
    .where(eq(posts.id, postId));
}

/**
 * Runs after a post is saved (via next/server `after`): screens the text,
 * keeps the more severe of the text and image verdicts, and acts on it.
 * - remove → soft-deleted by the AI filter, queued so a human can restore it
 * - flag / refused → queued for review
 * An unsure image verdict also queues the post (its image may already be public).
 * A flag from the local word filter (text-filter.ts) queues it too, AI or not.
 */
export async function screenPostText(
  postNo: number,
  imageScreening: Screening | null,
  filterFlag: Screening | null = null,
) {
  const post = await findPost(postNo);
  if (!post) return;
  const ai = await screenText(post.boardSlug, post.isOp ? post.subject : "", post.body);
  const text = worse(filterFlag, ai)!;
  const result = worse(imageScreening, text.verdict === "skipped" && imageScreening ? null : text)!;
  await saveScreening(post.id, result);

  if (text.verdict === "remove") {
    await softDelete(post, null);
    await queueForReview(post.id);
  } else if (
    text.verdict === "flag" ||
    text.verdict === "refused" ||
    imageScreening?.verdict === "flag" ||
    imageScreening?.verdict === "error"
  ) {
    await queueForReview(post.id);
  }
  refreshBoard(post.boardSlug);
}
