"use server";

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { bannedImages, boards, posts, threads } from "@/db/schema";
import { getViewer } from "@/lib/auth/session";
import { usableDhash } from "@/lib/board/blocklist";

// Human moderation. Deletes are soft (deleted_at + deleted_by) so a mistake can
// be undone from /admin. Deleting an OP hides the whole thread; deleting a
// reply removes it from the thread and its reply/image counts.

export type ModResult =
  | { ok: true; wasOp: boolean; boardSlug: string }
  | { ok: false; error: string };

async function requireAdmin() {
  const viewer = await getViewer();
  return viewer?.isAdmin ? viewer : null;
}

async function findPost(no: number) {
  const db = await getDb();
  const [row] = await db
    .select({
      id: posts.id,
      threadId: posts.threadId,
      isOp: posts.isOp,
      hasImage: sql<boolean>`${posts.attachmentUrl} is not null`,
      imageSha256: posts.imageSha256,
      imageDhash: posts.imageDhash,
      deletedAt: posts.deletedAt,
      boardSlug: boards.slug,
    })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .where(eq(posts.id, no))
    .limit(1);
  return row ?? null;
}

function refresh(boardSlug: string) {
  revalidatePath("/");
  revalidatePath(`/board/${boardSlug}`, "layout");
  revalidatePath("/admin");
}

type Post = NonNullable<Awaited<ReturnType<typeof findPost>>>;

/** Add a post's image to the blocklist. No-op if it has no image or is already listed. */
async function addToBlocklist(post: Post, adminId: string) {
  if (!post.imageSha256) return false;
  const db = await getDb();
  await db
    .insert(bannedImages)
    .values({
      sha256: post.imageSha256,
      dhash: usableDhash(post.imageDhash),
      sourcePostId: post.id,
      createdBy: adminId,
    })
    .onConflictDoNothing({ target: bannedImages.sha256 });
  revalidatePath("/admin");
  return true;
}

export async function deletePost(
  no: number,
  opts: { blockImage?: boolean } = {},
): Promise<ModResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Only admins can delete posts." };
  if (!Number.isSafeInteger(no) || no <= 0) return { ok: false, error: "Invalid post number." };

  const post = await findPost(no);
  if (!post) return { ok: false, error: "That post doesn't exist." };
  if (opts.blockImage === true) await addToBlocklist(post, admin.id);
  if (post.deletedAt) return { ok: true, wasOp: post.isOp, boardSlug: post.boardSlug };

  const db = await getDb();
  await db.transaction(async (tx) => {
    const changed = await tx
      .update(posts)
      .set({ deletedAt: new Date(), deletedBy: admin.id })
      .where(and(eq(posts.id, no), isNull(posts.deletedAt)))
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

  refresh(post.boardSlug);
  return { ok: true, wasOp: post.isOp, boardSlug: post.boardSlug };
}

/** Block an already-deleted post's image (from the admin page). */
export async function blockPostImage(no: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Only admins can block images." };
  if (!Number.isSafeInteger(no) || no <= 0) return { ok: false, error: "Invalid post number." };
  const post = await findPost(no);
  if (!post) return { ok: false, error: "That post doesn't exist." };
  if (!(await addToBlocklist(post, admin.id))) return { ok: false, error: "That post has no image." };
  return { ok: true };
}

/** Remove an entry from the image blocklist. */
export async function unblockImage(id: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Only admins can unblock images." };
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, error: "Invalid entry." };
  const db = await getDb();
  await db.delete(bannedImages).where(eq(bannedImages.id, id));
  revalidatePath("/admin");
  return { ok: true };
}

export async function restorePost(no: number): Promise<ModResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Only admins can restore posts." };
  if (!Number.isSafeInteger(no) || no <= 0) return { ok: false, error: "Invalid post number." };

  const post = await findPost(no);
  if (!post) return { ok: false, error: "That post doesn't exist." };
  if (!post.deletedAt) return { ok: true, wasOp: post.isOp, boardSlug: post.boardSlug };

  const db = await getDb();
  await db.transaction(async (tx) => {
    const changed = await tx
      .update(posts)
      .set({ deletedAt: null, deletedBy: null })
      .where(and(eq(posts.id, no), isNotNull(posts.deletedAt)))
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

  refresh(post.boardSlug);
  return { ok: true, wasOp: post.isOp, boardSlug: post.boardSlug };
}
