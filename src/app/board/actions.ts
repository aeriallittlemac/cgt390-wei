"use server";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { boards, moderationEvents, posts, threads, verifiedTripcodes } from "@/db/schema";
import { parseNameField, posterIdentity } from "@/lib/board/identity";
import { ImageError, processImage, type ProcessedImage } from "@/lib/board/images";
import { newMediaBase, putHeld, putPublic, uploadsAvailable } from "@/lib/board/storage";
import { aiConfigured, screenImage, type Screening } from "@/lib/moderation/screen";
import { checkText, type FilterResult } from "@/lib/moderation/text-filter";
import { classifyImage } from "@/lib/moderation/nsfw";
import { screenPostText } from "@/lib/moderation/posts";
import { LIMITS } from "@/lib/board/format";
import { getViewer } from "@/lib/auth/session";
import { liveOp } from "@/lib/board/queries";
import { findBlockedImage } from "@/lib/board/blocklist";

export type PostState = {
  ok: boolean;
  error?: string;
  postNo?: number;
  href?: string;
  /** Changes on every submit so client effects fire even for identical results. */
  nonce: number;
};

const isProd = process.env.NODE_ENV === "production";
const COOLDOWN_REPLY_S = isProd ? 30 : 5;
const COOLDOWN_THREAD_S = isProd ? 120 : 10;

const fileField = z
  .instanceof(File)
  .optional()
  .transform((f) => (f && f.size > 0 ? f : null));

const replySchema = z.object({
  board: z.string().min(1).max(32),
  opNo: z.coerce.number().int().positive(),
  name: z.string().max(LIMITS.name).default(""),
  body: z.string().max(LIMITS.body, `Posts are limited to ${LIMITS.body} characters.`).default(""),
  sage: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  image: fileField,
});

const threadSchema = z.object({
  board: z.string().min(1).max(32),
  subject: z.string().max(LIMITS.subject, `Subjects are limited to ${LIMITS.subject} characters.`).default(""),
  name: z.string().max(LIMITS.name).default(""),
  tag: z.string().max(32).default(""),
  body: z.string().max(LIMITS.body, `Posts are limited to ${LIMITS.body} characters.`).default(""),
  image: fileField,
});

function fail(error: string): PostState {
  return { ok: false, error, nonce: Date.now() };
}

/**
 * Local word filter (lib/moderation/text-filter.ts). A block is logged without
 * the post's text, so the log never stores the slur or the personal info.
 */
async function filterText(boardId: string, posterHash: string, ...parts: string[]) {
  const result = checkText(...parts);
  if (result.action === "block") {
    const db = await getDb();
    await db.insert(moderationEvents).values({
      kind: "text_blocked",
      boardId,
      posterHash,
      category: result.category,
      detail: result.reason,
    });
  }
  return result;
}

function filterScreening(r: FilterResult): Screening | null {
  return r.action === "flag" ? { verdict: "flag", category: r.category, reason: r.reason } : null;
}

/** FormData → plain object. Missing fields become `undefined` so zod defaults apply. */
function fields(fd: FormData) {
  const out: Record<string, FormDataEntryValue | undefined> = {};
  for (const key of ["board", "opNo", "name", "body", "sage", "subject", "tag", "image"]) {
    out[key] = fd.get(key) ?? undefined;
  }
  return out;
}

/** Seconds left on this poster's cooldown, or 0. */
async function cooldownLeft(posterHash: string, seconds: number, opOnly: boolean): Promise<number> {
  const db = await getDb();
  const [last] = await db
    .select({ at: posts.createdAt })
    .from(posts)
    .where(opOnly ? and(eq(posts.posterHash, posterHash), eq(posts.isOp, true)) : eq(posts.posterHash, posterHash))
    .orderBy(desc(posts.createdAt))
    .limit(1);
  if (!last) return 0;
  const elapsed = (Date.now() - last.at.getTime()) / 1000;
  return Math.max(0, Math.ceil(seconds - elapsed));
}

/** Public when screening passed; private ("held") when a human must look first. */
async function storeImage(img: ProcessedImage, held: boolean) {
  const base = newMediaBase();
  const put = held ? putHeld : putPublic;
  const [url, thumbUrl] = await Promise.all([
    put(`${base}.${img.fullExt}`, img.full, img.meta.mime),
    put(`${base}s.webp`, img.thumb, "image/webp"),
  ]);
  return {
    attachmentUrl: url,
    attachmentThumbUrl: thumbUrl,
    attachmentMeta: img.meta,
    imageSha256: img.sha256,
    imageDhash: img.dhash,
    imageStatus: held ? "held" : "ok",
    ...(held ? { flaggedAt: new Date() } : {}),
  };
}

async function isVerified(tripcode: string | null): Promise<boolean> {
  if (!tripcode) return false;
  const db = await getDb();
  const [row] = await db
    .select({ t: verifiedTripcodes.tripcode })
    .from(verifiedTripcodes)
    .where(eq(verifiedTripcodes.tripcode, tripcode))
    .limit(1);
  return Boolean(row);
}

type ImageContext = { boardId: string; boardSlug: string; posterHash: string; caption: string };

/**
 * Every upload is screened BEFORE anything is stored:
 *   1. blocklist (images moderators removed)  → rejected
 *   2. Claude screening (ANTHROPIC_API_KEY)   → ok:      published
 *                                               remove/refused: rejected, never stored, logged
 *                                               flag/error: stored privately, held for a human
 *      or, without a key, the free on-server nudity detector (lib/moderation/nsfw.ts):
 *                                               ok:      published
 *                                               remove:  rejected, never stored, logged
 *                                               flag:    published and queued for review
 *                                                        (held instead if NSFW_HOLD_UNSURE=1)
 *                                               error:   held for a human
 */
async function prepareImage(file: File | null, ctx: ImageContext) {
  if (!file) return null;
  if (!uploadsAvailable()) {
    throw new ImageError("Image uploads aren't set up on this site yet. Post without an image.");
  }
  try {
    const img = await processImage(file);
    if (await findBlockedImage(img.sha256, [img.dhash, img.dhashMirror])) {
      throw new ImageError("This image was removed by a moderator and can't be posted again.");
    }

    const useClaude = aiConfigured();
    const screening = useClaude
      ? await screenImage(ctx.boardSlug, img.full, ctx.caption)
      : await classifyImage(img.full);
    if (screening.verdict === "remove" || screening.verdict === "refused") {
      const db = await getDb();
      await db.insert(moderationEvents).values({
        kind: screening.verdict === "refused" ? "image_refused" : "image_rejected",
        boardId: ctx.boardId,
        posterHash: ctx.posterHash,
        imageSha256: img.sha256,
        category: screening.category,
        detail: screening.reason,
      });
      throw new ImageError("This image can't be posted here.");
    }
    const held = useClaude
      ? screening.verdict !== "ok"
      : screening.verdict === "error" || (screening.verdict === "flag" && process.env.NSFW_HOLD_UNSURE === "1");
    return { fields: await storeImage(img, held), screening };
  } catch (e) {
    if (e instanceof ImageError) throw e;
    console.error("[board] image pipeline failed", e);
    throw new ImageError("Couldn't process that image. Try a different file.");
  }
}

// ------------------------------------------------------------------- reply

export async function createReply(_prev: PostState, fd: FormData): Promise<PostState> {
  const parsed = replySchema.safeParse(fields(fd));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid post.");
  const input = parsed.data;
  const body = input.body.trim();
  if (!body && !input.image) return fail("Write something or attach an image.");

  const db = await getDb();
  const board = await getBoardBySlug(input.board);
  if (!board) return fail("That board doesn't exist.");

  const [op] = await db
    .select({ threadId: posts.threadId })
    .from(posts)
    .where(and(eq(posts.id, input.opNo), eq(posts.isOp, true), eq(posts.boardId, board.id)))
    .limit(1);
  if (!op) return fail("That thread doesn't exist.");

  const id = await posterIdentity();
  const wait = await cooldownLeft(id.posterHash, COOLDOWN_REPLY_S, false);
  if (wait > 0) return fail(`Slow down. You can post again in ${wait}s.`);

  const filtered = await filterText(board.id, id.posterHash, input.name.split("#")[0]!, body);
  if (filtered.action === "block") return fail(filtered.message);

  let prepared;
  try {
    prepared = await prepareImage(input.image, {
      boardId: board.id,
      boardSlug: board.slug,
      posterHash: id.posterHash,
      caption: body,
    });
  } catch (e) {
    return fail((e as Error).message);
  }
  const image = prepared?.fields;

  const { name, tripcode } = parseNameField(input.name);
  const isDev = await isVerified(tripcode);
  const accountId = (await getViewer())?.id ?? null;

  let postNo: number;
  try {
    postNo = await db.transaction(async (tx) => {
      // Re-check open state inside the transaction and bump atomically.
      const updated = await tx
        .update(threads)
        .set({
          replyCount: sql`${threads.replyCount} + 1`,
          imageCount: sql`${threads.imageCount} + ${image ? 1 : 0}`,
          lastBumpedAt: input.sage
            ? sql`${threads.lastBumpedAt}`
            : sql`case when ${threads.replyCount} < ${board.bumpLimit} then now() else ${threads.lastBumpedAt} end`,
        })
        .where(and(eq(threads.id, op.threadId), eq(threads.isLocked, false), eq(threads.isArchived, false)))
        .returning({ id: threads.id });
      if (updated.length === 0) throw new ClosedThreadError();

      const [row] = await tx
        .insert(posts)
        .values({
          threadId: op.threadId,
          boardId: board.id,
          posterName: name,
          tripcode,
          isDev,
          body,
          posterHash: id.posterHash,
          ipHash: id.ipHash,
          accountId,
          isOp: false,
          ...image,
        })
        .returning({ no: posts.id });
      return row!.no;
    });
  } catch (e) {
    if (e instanceof ClosedThreadError) return fail("This thread is closed to new replies.");
    throw e;
  }

  // Text screening runs after the response is sent, so posting stays fast.
  after(() => screenPostText(postNo, prepared?.screening ?? null, filterScreening(filtered)));

  revalidatePath(`/board/${board.slug}`);
  revalidatePath(`/board/${board.slug}/thread/${input.opNo}`);
  return { ok: true, postNo, nonce: Date.now() };
}

class ClosedThreadError extends Error {}

// ------------------------------------------------------------------ thread

export async function createThread(_prev: PostState, fd: FormData): Promise<PostState> {
  const parsed = threadSchema.safeParse(fields(fd));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid thread.");
  const input = parsed.data;
  const body = input.body.trim();
  const subject = input.subject.trim();
  if (!body && !subject && !input.image) {
    return fail("Give your thread a subject, some text, or an image.");
  }

  const board = await getBoardBySlug(input.board);
  if (!board) return fail("That board doesn't exist.");
  const tag = input.tag.trim();
  if (tag && !board.allowedTags.includes(tag)) return fail("Pick a tag from the list.");

  const id = await posterIdentity();
  const wait = await cooldownLeft(id.posterHash, COOLDOWN_THREAD_S, true);
  if (wait > 0) return fail(`You can start another thread in ${wait}s.`);

  const filtered = await filterText(board.id, id.posterHash, input.name.split("#")[0]!, subject, body);
  if (filtered.action === "block") return fail(filtered.message);

  let prepared;
  try {
    prepared = await prepareImage(input.image, {
      boardId: board.id,
      boardSlug: board.slug,
      posterHash: id.posterHash,
      caption: [subject, body].filter(Boolean).join("\n"),
    });
  } catch (e) {
    return fail((e as Error).message);
  }
  const image = prepared?.fields;

  const { name, tripcode } = parseNameField(input.name);
  const isDev = await isVerified(tripcode);
  const accountId = (await getViewer())?.id ?? null;
  const db = await getDb();

  const opNo = await db.transaction(async (tx) => {
    const [thread] = await tx
      .insert(threads)
      .values({ boardId: board.id, subject, tags: tag ? [tag] : [], imageCount: image ? 1 : 0 })
      .returning({ id: threads.id });

    const [op] = await tx
      .insert(posts)
      .values({
        threadId: thread!.id,
        boardId: board.id,
        posterName: name,
        tripcode,
        isDev,
        body,
        posterHash: id.posterHash,
        ipHash: id.ipHash,
        accountId,
        isOp: true,
        ...image,
      })
      .returning({ no: posts.id });

    // Thread limit: the oldest-bumped non-pinned threads past the cap fall into the archive.
    const overflow = await tx
      .select({ id: threads.id })
      .from(threads)
      .where(
        and(
          eq(threads.boardId, board.id),
          eq(threads.isArchived, false),
          eq(threads.isPinned, false),
          liveOp,
        ),
      )
      .orderBy(desc(threads.lastBumpedAt))
      .offset(board.threadLimit);
    if (overflow.length > 0) {
      await tx
        .update(threads)
        .set({ isArchived: true, archivedAt: new Date() })
        .where(inArray(threads.id, overflow.map((t) => t.id)));
    }
    return op!.no;
  });

  after(() => screenPostText(opNo, prepared?.screening ?? null, filterScreening(filtered)));

  revalidatePath(`/board/${board.slug}`);
  revalidatePath("/");
  // The client navigates (instead of a server redirect) so it can record the
  // new post number as "(You)" first.
  return { ok: true, postNo: opNo, href: `/board/${board.slug}/thread/${opNo}`, nonce: Date.now() };
}

async function getBoardBySlug(slug: string) {
  const db = await getDb();
  const [board] = await db.select().from(boards).where(eq(boards.slug, slug)).limit(1);
  return board ?? null;
}
