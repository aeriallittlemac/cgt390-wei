import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { del, get, put } from "@vercel/blob";
import { ImageError } from "./images";

/**
 * Attachment storage, in two areas:
 * - public: anyone can load it (approved images).
 * - held:   private; only admins can see it, through /admin/held/[file]
 *           (images waiting for review). Never linked publicly.
 *
 * Backends:
 * - BLOB_READ_WRITE_TOKEN set (Vercel → Storage → Blob) → Vercel Blob,
 *   public and private stores.
 * - Otherwise, local dev only → `.data/uploads` (served by /media/[file]) and
 *   `.data/held`. On Vercel without Blob, uploads are refused.
 */
export const LOCAL_UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");
const LOCAL_HELD_DIR = path.join(process.cwd(), ".data", "held");

/** Held refs are stored in posts.attachment_url as `held/<file>`. */
export const HELD_PREFIX = "held/";
export const MEDIA_FILE_RE = /^[0-9a-f]+s?\.(jpg|png|gif|webp)$/;

const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export function uploadsAvailable(): boolean {
  return useBlob() || !process.env.VERCEL;
}

function assertAvailable() {
  if (!uploadsAvailable()) {
    // Read-only filesystem: fail with a message the poster can act on.
    throw new ImageError("Image uploads aren't set up on this site yet. Post without an image.");
  }
}

/** Unguessable file name base, so held images can't be found by guessing. */
export function newMediaBase(): string {
  return randomBytes(12).toString("hex");
}

export function contentTypeFor(file: string): string {
  const ext = file.split(".").pop();
  return ext === "jpg" ? "image/jpeg" : `image/${ext}`;
}

export function isHeldRef(ref: string | null | undefined): ref is string {
  return Boolean(ref?.startsWith(HELD_PREFIX));
}

export function heldFileOf(ref: string): string {
  return ref.slice(HELD_PREFIX.length);
}

export async function putPublic(file: string, data: Buffer, contentType: string): Promise<string> {
  assertAvailable();
  if (useBlob()) {
    const res = await put(`media/${file}`, data, {
      access: "public",
      contentType,
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    });
    return res.url;
  }
  await fs.mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_UPLOAD_DIR, file), data);
  return `/media/${file}`;
}

export async function putHeld(file: string, data: Buffer, contentType: string): Promise<string> {
  assertAvailable();
  if (useBlob()) {
    await put(`held/${file}`, data, { access: "private", contentType, addRandomSuffix: false });
  } else {
    await fs.mkdir(LOCAL_HELD_DIR, { recursive: true });
    await fs.writeFile(path.join(LOCAL_HELD_DIR, file), data);
  }
  return HELD_PREFIX + file;
}

export async function readHeld(file: string): Promise<{ data: Buffer; contentType: string } | null> {
  if (!MEDIA_FILE_RE.test(file)) return null;
  if (useBlob()) {
    const res = await get(`held/${file}`, { access: "private" });
    if (!res || !res.stream) return null;
    const data = Buffer.from(await new Response(res.stream).arrayBuffer());
    return { data, contentType: contentTypeFor(file) };
  }
  try {
    return { data: await fs.readFile(path.join(LOCAL_HELD_DIR, file)), contentType: contentTypeFor(file) };
  } catch {
    return null;
  }
}

async function deleteHeld(file: string) {
  if (useBlob()) await del(`held/${file}`).catch(() => {});
  else await fs.rm(path.join(LOCAL_HELD_DIR, file), { force: true });
}

/** Approve: move a held image to public storage. Returns its public URL. */
export async function publishHeld(ref: string): Promise<string | null> {
  const file = heldFileOf(ref);
  const held = await readHeld(file);
  if (!held) return null;
  const url = await putPublic(file, held.data, held.contentType);
  await deleteHeld(file);
  return url;
}

async function readPublic(url: string): Promise<Buffer | null> {
  if (url.startsWith("/media/")) {
    const file = url.slice("/media/".length);
    if (!MEDIA_FILE_RE.test(file)) return null;
    return fs.readFile(path.join(LOCAL_UPLOAD_DIR, file)).catch(() => null);
  }
  const res = await fetch(url, { cache: "no-store" }).catch(() => null);
  return res?.ok ? Buffer.from(await res.arrayBuffer()) : null;
}

async function deletePublic(url: string) {
  if (url.startsWith("/media/")) {
    const file = url.slice("/media/".length);
    if (MEDIA_FILE_RE.test(file)) await fs.rm(path.join(LOCAL_UPLOAD_DIR, file), { force: true });
  } else if (useBlob()) {
    await del(url).catch(() => {});
  }
}

/**
 * Take a public image down into held storage (e.g. reported as illegal).
 * Returns the held ref, or null if the file couldn't be read.
 */
export async function holdPublic(url: string): Promise<string | null> {
  const file = url.split("/").pop() ?? "";
  if (!MEDIA_FILE_RE.test(file)) return null;
  const data = await readPublic(url);
  if (!data) return null;
  const ref = await putHeld(file, data, contentTypeFor(file));
  await deletePublic(url);
  return ref;
}
