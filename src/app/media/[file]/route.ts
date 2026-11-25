import fs from "node:fs/promises";
import path from "node:path";
import { LOCAL_UPLOAD_DIR } from "@/lib/board/storage";

// Local-dev attachment serving. In production attachments live in Supabase Storage.
const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const file = (await params).file;
  const ext = file.split(".").pop() ?? "";
  // Names are generated server-side as <digits+hex>[s].<ext>; reject anything else.
  if (!/^[0-9a-f]+s?\.(jpg|png|gif|webp)$/.test(file) || !TYPES[ext]) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const data = await fs.readFile(path.join(LOCAL_UPLOAD_DIR, file));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[ext],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
