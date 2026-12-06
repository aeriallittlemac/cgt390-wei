"use server";

import { z } from "zod";
import { fingerprintImage, ImageError } from "@/lib/board/images";
import { searchByImage, type SearchHit } from "@/lib/board/queries";
import { MAX_DISTANCE } from "@/lib/board/blocklist";

export type ImageSearchState = { ok: boolean; error?: string; hits?: SearchHit[]; nonce: number };

const input = z.object({
  image: z.instanceof(File),
  board: z.string().max(32).optional(),
  scope: z.enum(["all", "live", "archived"]).catch("all"),
});

/** Find posts with the same picture as an uploaded image. The upload is never stored. */
export async function searchImage(_prev: ImageSearchState, fd: FormData): Promise<ImageSearchState> {
  const parsed = input.safeParse({
    image: fd.get("image"),
    board: (fd.get("board") as string | null) || undefined,
    scope: fd.get("scope"),
  });
  if (!parsed.success || parsed.data.image.size === 0) {
    return { ok: false, error: "Choose an image to search with.", nonce: Date.now() };
  }
  try {
    const fp = await fingerprintImage(parsed.data.image);
    const hits = await searchByImage(fp.sha256, [fp.dhash, fp.dhashMirror], {
      board: parsed.data.board,
      scope: parsed.data.scope,
    }, MAX_DISTANCE);
    return { ok: true, hits, nonce: Date.now() };
  } catch (e) {
    if (e instanceof ImageError) return { ok: false, error: e.message, nonce: Date.now() };
    console.error("[search] image search failed", e);
    return { ok: false, error: "Image search failed. Try again.", nonce: Date.now() };
  }
}
