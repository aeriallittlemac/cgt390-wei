import { getViewer } from "@/lib/auth/session";
import { readHeld } from "@/lib/board/storage";

// Held images (waiting for review) are private. Only admins can load them,
// and responses are never cached.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return new Response("Not found", { status: 404 });

  const held = await readHeld((await params).file);
  if (!held) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(held.data), {
    headers: {
      "Content-Type": held.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
