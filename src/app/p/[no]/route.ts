import { NextResponse, type NextRequest } from "next/server";
import { getPostLocation } from "@/lib/board/queries";

// Permalink for any post number: /p/123 → /board/<slug>/thread/<op>#p123
export async function GET(req: NextRequest, { params }: { params: Promise<{ no: string }> }) {
  const no = Number((await params).no);
  if (!Number.isSafeInteger(no) || no <= 0) return new NextResponse("Not found", { status: 404 });
  const loc = await getPostLocation(no);
  if (!loc) return new NextResponse("Post not found (it may have been deleted).", { status: 404 });
  return NextResponse.redirect(new URL(`/board/${loc.boardSlug}/thread/${loc.opNo}#p${no}`, req.url));
}
