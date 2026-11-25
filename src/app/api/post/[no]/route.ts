import { NextResponse } from "next/server";
import { getPostLocation, getPublicPost } from "@/lib/board/queries";

// JSON for cross-thread hover previews. Public fields only (no hashes).
export async function GET(_req: Request, { params }: { params: Promise<{ no: string }> }) {
  const no = Number((await params).no);
  if (!Number.isSafeInteger(no) || no <= 0) {
    return NextResponse.json({ error: "bad post number" }, { status: 400 });
  }
  const [post, loc] = await Promise.all([getPublicPost(no), getPostLocation(no)]);
  if (!post || !loc) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(
    { post, href: `/board/${loc.boardSlug}/thread/${loc.opNo}#p${no}` },
    { headers: { "Cache-Control": "public, max-age=30" } },
  );
}
