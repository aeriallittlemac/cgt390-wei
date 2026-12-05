import "server-only";
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bannedImages,
  boards,
  moderationEvents,
  posts,
  threads,
  verifiedTripcodes,
  type AttachmentMeta,
} from "@/db/schema";
import type { PublicPost } from "./format";

export type BoardSummary = Awaited<ReturnType<typeof listBoards>>[number];
export type CatalogThread = Awaited<ReturnType<typeof getCatalog>>[number];
export type ThreadPage = NonNullable<Awaited<ReturnType<typeof getThreadByOpNo>>>;

export async function listBoards() {
  const db = await getDb();
  const rows = await db
    .select({
      slug: boards.slug,
      name: boards.name,
      description: boards.description,
      theme: boards.theme,
      // Correlated subqueries: reference the outer row as "boards"."id" explicitly
      // (an interpolated column renders unqualified and binds to the inner table).
      threadCount: sql<number>`(select count(*)::int from threads t where t.board_id = "boards"."id" and not t.is_archived
        and exists (select 1 from posts o where o.thread_id = t.id and o.is_op and o.deleted_at is null))`,
      postCount: sql<number>`(select count(*)::int from posts p where p.board_id = "boards"."id" and p.deleted_at is null)`,
      postsToday: sql<number>`(select count(*)::int from posts p where p.board_id = "boards"."id" and p.created_at > now() - interval '24 hours')`,
      lastBump: sql<string | null>`(select max(t.last_bumped_at)::text from threads t where t.board_id = "boards"."id")`,
    })
    .from(boards)
    .orderBy(asc(boards.sortOrder), asc(boards.name));
  return rows;
}

export async function getBoard(slug: string) {
  const db = await getDb();
  const [board] = await db.select().from(boards).where(eq(boards.slug, slug)).limit(1);
  return board ?? null;
}

/**
 * True for a `threads` row whose OP hasn't been deleted by a moderator.
 * Use only in queries whose outer table is `threads` (not aliased).
 */
export const liveOp = sql`exists (select 1 from posts o where o.thread_id = "threads"."id" and o.is_op and o.deleted_at is null)`;

/** Live (non-archived) threads in bump order, pinned first, with their OP. */
export async function getCatalog(boardId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      subject: threads.subject,
      tags: threads.tags,
      replyCount: threads.replyCount,
      imageCount: threads.imageCount,
      isPinned: threads.isPinned,
      isLocked: threads.isLocked,
      lastBumpedAt: threads.lastBumpedAt,
      createdAt: threads.createdAt,
      opNo: posts.id,
      opBody: posts.body,
      opName: posts.posterName,
      opTrip: posts.tripcode,
      opIsDev: posts.isDev,
      thumbUrl: posts.attachmentThumbUrl,
      imageMeta: posts.attachmentMeta,
      imageStatus: posts.imageStatus,
    })
    .from(threads)
    .innerJoin(posts, and(eq(posts.threadId, threads.id), eq(posts.isOp, true), isNull(posts.deletedAt)))
    .where(and(eq(threads.boardId, boardId), eq(threads.isArchived, false)))
    .orderBy(desc(threads.isPinned), desc(threads.lastBumpedAt));
  return rows.map(({ imageStatus, ...r }) => ({
    ...r,
    // Held images stay hidden in the catalog too.
    thumbUrl: imageStatus === "held" ? null : r.thumbUrl,
    imageMeta: imageStatus === "held" ? null : r.imageMeta,
    imageHeld: imageStatus === "held" && Boolean(r.thumbUrl),
    lastBumpedAt: r.lastBumpedAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
}

export type TrendingThread = NonNullable<Awaited<ReturnType<typeof getTrendingThread>>>;

/**
 * The site's hottest live thread: most posts in the last 24 hours (ties: latest bump).
 * With no activity that day it's just the most recently bumped thread (`recent` = 0).
 */
export async function getTrendingThread() {
  const db = await getDb();
  const recent = sql<number>`(select count(*)::int from posts r where r.thread_id = "threads"."id"
    and r.deleted_at is null and r.created_at > now() - interval '24 hours')`;
  const [row] = await db
    .select({
      boardSlug: boards.slug,
      boardName: boards.name,
      subject: threads.subject,
      tags: threads.tags,
      replyCount: threads.replyCount,
      imageCount: threads.imageCount,
      lastBumpedAt: threads.lastBumpedAt,
      recent,
      opNo: posts.id,
      opBody: posts.body,
      thumbUrl: posts.attachmentThumbUrl,
      imageStatus: posts.imageStatus,
    })
    .from(threads)
    .innerJoin(boards, eq(boards.id, threads.boardId))
    .innerJoin(posts, and(eq(posts.threadId, threads.id), eq(posts.isOp, true), isNull(posts.deletedAt)))
    .where(eq(threads.isArchived, false))
    .orderBy(desc(recent), desc(threads.lastBumpedAt))
    .limit(1);
  if (!row) return null;
  const { imageStatus, ...r } = row;
  return {
    ...r,
    thumbUrl: imageStatus === "held" ? null : r.thumbUrl,
    lastBumpedAt: r.lastBumpedAt.toISOString(),
  };
}

/** Locate any post by its public number (for /p/[no] and hover previews). */
export async function getPostLocation(no: number) {
  const db = await getDb();
  const [row] = await db
    .select({ threadId: posts.threadId, boardSlug: boards.slug, deleted: posts.deletedAt })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .where(eq(posts.id, no))
    .limit(1);
  if (!row || row.deleted) return null;
  const [op] = await db
    .select({ no: posts.id })
    .from(posts)
    .where(and(eq(posts.threadId, row.threadId), eq(posts.isOp, true)))
    .limit(1);
  if (!op) return null;
  return { boardSlug: row.boardSlug, opNo: op.no };
}

const publicPostColumns = {
  no: posts.id,
  isOp: posts.isOp,
  name: posts.posterName,
  tripcode: posts.tripcode,
  isDev: posts.isDev,
  devLabel: verifiedTripcodes.label,
  body: posts.body,
  createdAt: posts.createdAt,
  url: posts.attachmentUrl,
  thumbUrl: posts.attachmentThumbUrl,
  meta: posts.attachmentMeta,
  imageStatus: posts.imageStatus,
};

type PublicPostRow = {
  no: number;
  isOp: boolean;
  name: string;
  tripcode: string | null;
  isDev: boolean;
  devLabel: string | null;
  body: string;
  createdAt: Date;
  url: string | null;
  thumbUrl: string | null;
  meta: AttachmentMeta | null;
  imageStatus: string;
};

function toPublicPost(r: PublicPostRow): PublicPost {
  // A held image is never exposed publicly, not even its private ref.
  const held = r.imageStatus === "held";
  return {
    imageHeld: held && Boolean(r.url),
    no: r.no,
    isOp: r.isOp,
    name: r.name,
    tripcode: r.tripcode,
    isDev: r.isDev,
    devLabel: r.isDev ? r.devLabel : null,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    image:
      !held && r.url && r.thumbUrl && r.meta
        ? {
            url: r.url,
            thumbUrl: r.thumbUrl,
            name: r.meta.name,
            size: r.meta.size,
            width: r.meta.width,
            height: r.meta.height,
          }
        : null,
  };
}

export async function getPublicPost(no: number): Promise<PublicPost | null> {
  const db = await getDb();
  const [row] = await db
    .select(publicPostColumns)
    .from(posts)
    .leftJoin(verifiedTripcodes, eq(verifiedTripcodes.tripcode, posts.tripcode))
    .where(and(eq(posts.id, no), isNull(posts.deletedAt)))
    .limit(1);
  return row ? toPublicPost(row) : null;
}

/** Thread addressed by its OP's post number. Returns null if `opNo` isn't an OP. */
export async function getThreadByOpNo(boardId: string, opNo: number) {
  const db = await getDb();
  const [thread] = await db
    .select({
      id: threads.id,
      subject: threads.subject,
      tags: threads.tags,
      replyCount: threads.replyCount,
      imageCount: threads.imageCount,
      isPinned: threads.isPinned,
      isLocked: threads.isLocked,
      isArchived: threads.isArchived,
    })
    .from(threads)
    // A thread whose OP was deleted by a moderator is gone as a whole.
    .innerJoin(posts, and(eq(posts.threadId, threads.id), eq(posts.isOp, true), isNull(posts.deletedAt)))
    .where(and(eq(threads.boardId, boardId), eq(posts.id, opNo)))
    .limit(1);
  if (!thread) return null;

  const rows = await db
    .select(publicPostColumns)
    .from(posts)
    .leftJoin(verifiedTripcodes, eq(verifiedTripcodes.tripcode, posts.tripcode))
    .where(and(eq(posts.threadId, thread.id), isNull(posts.deletedAt)))
    .orderBy(asc(posts.id));

  return { ...thread, opNo, posts: rows.map(toPublicPost) };
}

/** Post numbers in a thread written by this account (for "(You)" on any device). */
export async function getOwnPostNos(threadId: string, accountId: string): Promise<number[]> {
  const db = await getDb();
  const rows = await db
    .select({ no: posts.id })
    .from(posts)
    .where(and(eq(posts.threadId, threadId), eq(posts.accountId, accountId)));
  return rows.map((r) => r.no);
}

/**
 * A post as listed on "My posts" or the admin page: where it lives, a body
 * excerpt, and moderation state. Never includes poster/IP hashes.
 */
const listedPostColumns = {
  no: posts.id,
  isOp: posts.isOp,
  body: posts.body,
  hasImage: sql<boolean>`${posts.attachmentUrl} is not null`,
  name: posts.posterName,
  tripcode: posts.tripcode,
  createdAt: posts.createdAt,
  deletedAt: posts.deletedAt,
  boardSlug: boards.slug,
  subject: threads.subject,
  opNo: sql<number>`(select o.id from posts o where o.thread_id = "posts"."thread_id" and o.is_op limit 1)`,
  threadGone: sql<boolean>`not exists (select 1 from posts o where o.thread_id = "posts"."thread_id" and o.is_op and o.deleted_at is null)`,
  imageBlocked: sql<boolean>`exists (select 1 from banned_images b where b.sha256 = "posts"."image_sha256")`,
};

export type ListedPost = Awaited<ReturnType<typeof getAccountPosts>>[number];

function listed<T extends { createdAt: Date; deletedAt: Date | null }>(r: T) {
  return { ...r, createdAt: r.createdAt.toISOString(), deletedAt: r.deletedAt?.toISOString() ?? null };
}

export async function getAccountPosts(accountId: string, limit = 200) {
  const db = await getDb();
  const rows = await db
    .select(listedPostColumns)
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .innerJoin(threads, eq(threads.id, posts.threadId))
    .where(eq(posts.accountId, accountId))
    .orderBy(desc(posts.id))
    .limit(limit);
  return rows.map(listed);
}

/** Newest live posts across all boards, for the admin page. */
export async function getRecentPosts(limit = 50) {
  const db = await getDb();
  const rows = await db
    .select(listedPostColumns)
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .innerJoin(threads, eq(threads.id, posts.threadId))
    .where(isNull(posts.deletedAt))
    .orderBy(desc(posts.id))
    .limit(limit);
  return rows.map(listed);
}

/** URL an ADMIN page can use for an image: held refs go through the admin-only route. */
export function adminImageUrl(ref: string | null): string | null {
  if (!ref) return null;
  return ref.startsWith("held/") ? `/admin/held/${ref.slice("held/".length)}` : ref;
}

export type QueueItem = Awaited<ReturnType<typeof getReviewQueue>>[number];

/**
 * Posts waiting for a human: flagged or removed by the AI, images held for
 * review, or reported. Oldest first, so nothing waits forever.
 */
export async function getReviewQueue(limit = 100) {
  const db = await getDb();
  const rows = await db
    .select({
      ...listedPostColumns,
      deletedBy: posts.deletedBy,
      imageStatus: posts.imageStatus,
      thumbRef: posts.attachmentThumbUrl,
      fullRef: posts.attachmentUrl,
      aiVerdict: posts.aiVerdict,
      aiCategory: posts.aiCategory,
      aiReason: posts.aiReason,
      flaggedAt: posts.flaggedAt,
      openReports: sql<number>`(select count(*)::int from reports r where r.post_id = "posts"."id" and r.resolved_at is null)`,
      reportReasons: sql<string[]>`coalesce((select array_agg(distinct r.reason) from reports r where r.post_id = "posts"."id" and r.resolved_at is null), '{}')`,
    })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .innerJoin(threads, eq(threads.id, posts.threadId))
    .where(and(isNotNull(posts.flaggedAt), isNull(posts.reviewedAt)))
    .orderBy(asc(posts.flaggedAt))
    .limit(limit);
  return rows.map(({ thumbRef, fullRef, flaggedAt, ...r }) => ({
    ...listed(r),
    removedByAi: Boolean(r.deletedAt) && r.deletedBy === null,
    thumbUrl: adminImageUrl(thumbRef),
    fullUrl: adminImageUrl(fullRef),
    flaggedAt: flaggedAt?.toISOString() ?? null,
  }));
}

/** Uploads rejected before storage (images themselves are never kept). */
export async function getModerationEvents(limit = 50) {
  const db = await getDb();
  const rows = await db
    .select({
      id: moderationEvents.id,
      kind: moderationEvents.kind,
      category: moderationEvents.category,
      detail: moderationEvents.detail,
      imageSha256: moderationEvents.imageSha256,
      boardSlug: boards.slug,
      createdAt: moderationEvents.createdAt,
    })
    .from(moderationEvents)
    .leftJoin(boards, eq(boards.id, moderationEvents.boardId))
    .orderBy(desc(moderationEvents.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export type BlockedImage = Awaited<ReturnType<typeof getBlockedImages>>[number];

/** The image blocklist, newest first, with where each entry came from. */
export async function getBlockedImages(limit = 100) {
  const db = await getDb();
  const rows = await db
    .select({
      id: bannedImages.id,
      createdAt: bannedImages.createdAt,
      hitCount: bannedImages.hitCount,
      lastHitAt: bannedImages.lastHitAt,
      exactOnly: sql<boolean>`${bannedImages.dhash} is null`,
      sourceNo: bannedImages.sourcePostId,
      thumbUrl: posts.attachmentThumbUrl,
      boardSlug: boards.slug,
      blockedBy: sql<string | null>`(select a.username from accounts a where a.id = ${bannedImages.createdBy})`,
    })
    .from(bannedImages)
    .leftJoin(posts, eq(posts.id, bannedImages.sourcePostId))
    .leftJoin(boards, eq(boards.id, posts.boardId))
    .orderBy(desc(bannedImages.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    thumbUrl: adminImageUrl(r.thumbUrl),
    createdAt: r.createdAt.toISOString(),
    lastHitAt: r.lastHitAt?.toISOString() ?? null,
  }));
}

/** Recently deleted posts, newest deletion first, with who deleted them. */
export async function getDeletedPosts(limit = 50) {
  const db = await getDb();
  const rows = await db
    .select({
      ...listedPostColumns,
      deletedBy: sql<string | null>`(select a.username from accounts a where a.id = "posts"."deleted_by")`,
    })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .innerJoin(threads, eq(threads.id, posts.threadId))
    .where(isNotNull(posts.deletedAt))
    .orderBy(desc(posts.deletedAt))
    .limit(limit);
  return rows.map(listed);
}
