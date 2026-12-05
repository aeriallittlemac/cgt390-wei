import type { Metadata } from "next";
import Link from "next/link";
import { GoogleAnalytics } from "@next/third-parties/google";
import { getViewer } from "@/lib/auth/session";
import { signOut } from "@/app/account/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "I Wanna Be Board",
    template: "%s · I Wanna Be Board",
  },
  description: "Anonymous imageboard for the I Wanna Be community. No account needed.",
};

// Google Analytics: production deploy only, so local dev and Vercel preview
// deploys don't pollute the stats. NEXT_PUBLIC_GA_ID overrides the default.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-YNCV170XSN";
const trackAnalytics = process.env.VERCEL_ENV === "production";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getViewer();

  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
              <Link href="/" className="font-bold tracking-tight">
                I Wanna Be <span className="text-accent">Board</span>
              </Link>
              <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm text-muted">
                <Link href="/" className="hover:text-text">Boards</Link>
                <span className="cursor-not-allowed text-faint" title="Milestone 3">
                  Archive
                </span>
                {viewer ? (
                  <>
                    <Link href="/me" className="hover:text-text">My posts</Link>
                    {viewer.isAdmin && (
                      <Link href="/admin" className="font-medium text-danger hover:brightness-125">
                        Admin
                      </Link>
                    )}
                    <form action={signOut} className="flex items-center gap-2">
                      <span className="text-faint">{viewer.username}</span>
                      <button type="submit" className="hover:text-text">Sign out</button>
                    </form>
                  </>
                ) : (
                  <Link href="/login" className="hover:text-text">Sign in</Link>
                )}
              </nav>
            </div>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
          <footer className="border-t border-line py-5 text-center text-xs text-faint">
            No account needed. Posts are public and archived; signing in only lets you find your own.
            <br />
            Posts and images are screened by an AI service (Anthropic) to catch rule-breaking content.
          </footer>
        </div>
      </body>
      {trackAnalytics && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
