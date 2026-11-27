import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { ImageError } from "./images";

/**
 * Attachment storage.
 * - Supabase configured → public `board-attachments` bucket.
 * - Otherwise           → `.data/uploads`, served by `/media/[file]` (local dev only;
 *   Vercel's filesystem is read-only, so production must use Supabase).
 */
export const LOCAL_UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");
const BUCKET = "board-attachments";

function useSupabase(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** 4chan-style name: millisecond timestamp + a little entropy. */
export function newMediaBase(): string {
  return `${Date.now()}${randomBytes(2).toString("hex")}`;
}

export async function putMedia(
  filename: string,
  data: Buffer,
  contentType: string,
): Promise<string> {
  if (useSupabase()) {
    const supabase = createServiceClient();
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(filename, data, { contentType, upsert: false, cacheControl: "31536000" });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    return supabase.storage.from(BUCKET).getPublicUrl(filename).data.publicUrl;
  }
  if (process.env.VERCEL) {
    // Read-only filesystem: fail with a message the poster can act on.
    throw new ImageError("Image uploads aren't set up on this site yet. Post without an image.");
  }
  await fs.mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_UPLOAD_DIR, filename), data);
  return `/media/${filename}`;
}
