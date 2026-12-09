"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { bannedImages, moderationEvents, posts } from "@/db/schema";
import { getViewer } from "@/lib/auth/session";
import { usableDhash } from "@/lib/board/blocklist";
import {
  findPost,
  markReviewed,
  refreshBoard,
  releaseImage,
  softDelete,
  undelete,
  type ModPost,
} from "@/lib/moderation/posts";

// Human moderation. Every action re-checks the role on the server: moderators
// (admins and janitors) delete, approve, and restore; only admins touch the image blocklist.
// Deletes are soft (deleted_at + deleted_by) so a mistake can be undone from
// /admin. Deleting an OP hides the whole thread.

export type ModResult =
  | { ok: true; wasOp: boolean; boardSlug: string }
  | { ok: false; error: string };
type Simple = { ok: true } | { ok: false; error: string };

async function requireAdmin() {
  const viewer = await getViewer();
  return viewer?.isAdmin ? viewer : null;
}

async function requireMod() {
  const viewer = await getViewer();
  return viewer?.isMod ? viewer : null;
}

/**
 * Append-only change log for human moderation (shown on /admin to admins).
 * Records who acted, on which post, and when; never the post's text.
 */
async function logAction(kind: string, by: { username: string }, post: ModPost | null, extra = "") {
  const db = await getDb();
  await db.insert(moderationEvents).values({
    kind,
    detail: (post ? "/" + post.boardSlug + "/ >>" + post.id + " " : "") + "by " + by.username + (extra ? " · " + extra : ""),
    boardId: null,
    category: post?.isOp ? "thread" : post ? "reply" : null,
  });
}

const validNo = (no: unknown): no is number => Number.isSafeInteger(no) && (no as number) > 0;

/** Add a post's image to the blocklist. No-op if it has no image or is already listed. */
async function addToBlocklist(post: ModPost, adminId: string) {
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

export async function deletePost(no: number, opts: { blockImage?: boolean } = {}): Promise<ModResult> {
  const admin = await requireMod();
  if (!admin) return { ok: false, error: "Only moderators can delete posts." };
  if (opts?.blockImage === true && !admin.isAdmin) {
    return { ok: false, error: "Only admins can block images. Delete the post without blocking." };
  }
  if (!validNo(no)) return { ok: false, error: "Invalid post number." };

  const post = await findPost(no);
  if (!post) return { ok: false, error: "That post doesn't exist." };
  if (opts?.blockImage === true) await addToBlocklist(post, admin.id);
  // An AI-removed post stays deleted but now counts as removed by this admin.
  if (post.deletedAt && post.deletedBy === null) {
    const db = await getDb();
    await db.update(posts).set({ deletedBy: admin.id }).where(eq(posts.id, post.id));
  }
  if (!post.deletedAt) await softDelete(post, admin.id);
  await markReviewed(post.id, admin.id);
  await logAction("mod_delete", admin, post, opts?.blockImage ? "image blocked" : "");

  refreshBoard(post.boardSlug);
  return { ok: true, wasOp: post.isOp, boardSlug: post.boardSlug };
}

/**
 * Approve: the post is fine. Restores it if the AI filter removed it, shows a
 * held image, resolves its reports, and takes it out of the review queue.
 */
export async function approvePost(no: number): Promise<ModResult> {
  const admin = await requireMod();
  if (!admin) return { ok: false, error: "Only moderators can approve posts." };
  if (!validNo(no)) return { ok: false, error: "Invalid post number." };

  const post = await findPost(no);
  if (!post) return { ok: false, error: "That post doesn't exist." };
  if (post.imageStatus === "held" && !(await releaseImage(post))) {
    return { ok: false, error: "Couldn't publish the held image. Try again, or delete the post." };
  }
  if (post.deletedAt && post.deletedBy === null) await undelete(post);
  await markReviewed(post.id, admin.id);
  await logAction("mod_approve", admin, post);

  refreshBoard(post.boardSlug);
  return { ok: true, wasOp: post.isOp, boardSlug: post.boardSlug };
}

/** Block an already-deleted post's image (from the admin page). */
export async function blockPostImage(no: number): Promise<Simple> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Only admins can block images." };
  if (!validNo(no)) return { ok: false, error: "Invalid post number." };
  const post = await findPost(no);
  if (!post) return { ok: false, error: "That post doesn't exist." };
  if (!(await addToBlocklist(post, admin.id))) return { ok: false, error: "That post has no image." };
  await logAction("mod_block_image", admin, post);
  return { ok: true };
}

/** Remove an entry from the image blocklist. */
export async function unblockImage(id: number): Promise<Simple> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Only admins can unblock images." };
  if (!validNo(id)) return { ok: false, error: "Invalid entry." };
  const db = await getDb();
  await db.delete(bannedImages).where(eq(bannedImages.id, id));
  await logAction("mod_unblock_image", admin, null, "blocklist entry " + id);
  revalidatePath("/admin");
  return { ok: true };
}

export async function restorePost(no: number): Promise<ModResult> {
  const admin = await requireMod();
  if (!admin) return { ok: false, error: "Only moderators can restore posts." };
  if (!validNo(no)) return { ok: false, error: "Invalid post number." };

  const post = await findPost(no);
  if (!post) return { ok: false, error: "That post doesn't exist." };
  if (post.deletedAt) await undelete(post);
  await markReviewed(post.id, admin.id);
  await logAction("mod_restore", admin, post);

  refreshBoard(post.boardSlug);
  return { ok: true, wasOp: post.isOp, boardSlug: post.boardSlug };
}
