import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Supabase session refresh is only needed on the (parked) auth-backed routes.
// The board is anonymous and never touches auth, so it isn't matched here.
export async function middleware(request: NextRequest) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next();
  }
  return await updateSession(request);
}

export const config = {
  matcher: ["/admin/:path*", "/events/:path*", "/login", "/logout", "/auth/:path*"],
};
