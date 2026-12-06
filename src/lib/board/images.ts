import "server-only";
import { createHash } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import type { AttachmentMeta } from "@/db/schema";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_DIMENSION = 8000;
const THUMB_SIZE = 250;

const FORMATS = {
  jpeg: { ext: "jpg", mime: "image/jpeg" },
  png: { ext: "png", mime: "image/png" },
  gif: { ext: "gif", mime: "image/gif" },
  webp: { ext: "webp", mime: "image/webp" },
} as const;
type Format = keyof typeof FORMATS;

export class ImageError extends Error {}

export type ProcessedImage = {
  full: Buffer;
  fullExt: string;
  thumb: Buffer;
  meta: AttachmentMeta;
  sha256: string;
  dhash: string;
  /** dHash of the left-right mirrored image, to catch flipped reposts. Not stored. */
  dhashMirror: string;
};

/**
 * Validate by actually decoding (never trust the client MIME type), re-encode to
 * strip EXIF/GPS, make a WebP thumbnail, and compute hashes for archive search:
 * sha256 of the original bytes (exact re-upload match) and a 64-bit dHash
 * (near-duplicate match by Hamming distance).
 */
export async function processImage(file: File): Promise<ProcessedImage> {
  if (file.size === 0) throw new ImageError("Empty file.");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ImageError(`Image is over ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
  }
  const input = Buffer.from(await file.arrayBuffer());

  let info: Metadata;
  try {
    info = await sharp(input, { limitInputPixels: MAX_DIMENSION * MAX_DIMENSION }).metadata();
  } catch {
    throw new ImageError("That file isn't a readable image.");
  }
  const format = info.format as Format | undefined;
  if (!format || !(format in FORMATS)) {
    throw new ImageError("Only JPG, PNG, GIF, and WebP images are allowed.");
  }
  const width = info.width ?? 0;
  const height = info.pageHeight ?? info.height ?? 0;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw new ImageError(`Image is larger than ${MAX_DIMENSION}px on a side.`);
  }

  const animated = (info.pages ?? 1) > 1;
  // .rotate() bakes EXIF orientation in; output carries no metadata by default.
  const base = sharp(input, { animated }).rotate();
  let full: Buffer;
  switch (format) {
    case "jpeg":
      full = await base.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
      break;
    case "png":
      full = await base.png({ compressionLevel: 9 }).toBuffer();
      break;
    case "gif":
      full = await base.gif().toBuffer();
      break;
    case "webp":
      full = await base.webp({ quality: 90 }).toBuffer();
      break;
  }

  const thumb = await sharp(input)
    .rotate()
    .resize(THUMB_SIZE, THUMB_SIZE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  return {
    full,
    fullExt: FORMATS[format].ext,
    thumb,
    meta: {
      name: file.name.slice(0, 120) || "image",
      mime: FORMATS[format].mime,
      size: full.length,
      width,
      height,
    },
    sha256: createHash("sha256").update(input).digest("hex"),
    dhash: await dHash(input),
    dhashMirror: await dHash(input, true),
  };
}

/** Just the hashes, for searching by image (nothing is stored). */
export async function fingerprintImage(file: File) {
  if (file.size === 0) throw new ImageError("Empty file.");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ImageError(`Image is over ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
  }
  const input = Buffer.from(await file.arrayBuffer());
  try {
    await sharp(input, { limitInputPixels: MAX_DIMENSION * MAX_DIMENSION }).metadata();
    return {
      sha256: createHash("sha256").update(input).digest("hex"),
      dhash: await dHash(input),
      dhashMirror: await dHash(input, true),
    };
  } catch {
    throw new ImageError("That file isn't a readable image.");
  }
}

async function dHash(input: Buffer, mirror = false): Promise<string> {
  let img = sharp(input).rotate();
  if (mirror) img = img.flop();
  const px = await img
    .grayscale()
    .resize(9, 8, { fit: "fill" })
    .raw()
    .toBuffer();
  let bits = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits = (bits << 1n) | (px[y * 9 + x]! > px[y * 9 + x + 1]! ? 1n : 0n);
    }
  }
  return bits.toString(16).padStart(16, "0");
}
