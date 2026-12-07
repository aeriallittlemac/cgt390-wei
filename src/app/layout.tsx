import type { Metadata } from "next";
import Link from "next/link";
import { GoogleAnalytics } from "@next/third-parties/google";
import { getViewer } from "@/lib/auth/session";
import { signOut } from "@/app/account/actions";
import { Cameos } from "@/components/game/Cameos";
import { CharacterDodge } from "@/components/game/CharacterDodge";
import { getLayout } from "@/lib/site/layout";
import { aiConfigured } from "@/lib/moderation/screen";
import { Pixelify_Sans } from "next/font/google";
import "./globals.css";

// Body text: a legible pixel font (self-hosted by next/font at build time).
const pixelify = Pixelify_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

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
  const [viewer, layout] = await Promise.all([getViewer(), getLayout()]);

  return (
    <html lang="en" className={pixelify.variable}>
      <body>
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 border-b-[3px] border-panel-edge bg-panel/95 text-white backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
              <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="I Wanna Be Board home">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/game/logo.png" alt="" width={72} height={40} className="h-10 w-auto" />
                <span className="font-pixel hidden text-sm uppercase text-white/90 sm:inline">Board</span>
              </Link>
              <nav className="font-pixel flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-xs uppercase text-white/70">
                <Link href="/" className="hover:text-white">Boards</Link>
                <Link href="/search" className="hover:text-white">Search</Link>
                <Link href="/ask" className="hover:text-white">Ask</Link>
                <Link href="/rules" className="hover:text-white">Rules</Link>
                {viewer ? (
                  <>
                    <Link href="/me" className="hover:text-white">My posts</Link>
                    {viewer.isMod && (
                      <Link href="/admin" className="text-danger hover:brightness-125">
                        {viewer.isAdmin ? "Admin" : "Mod"}
                      </Link>
                    )}
                    <form action={signOut} className="flex items-center gap-2">
                      <span className="hidden normal-case text-white/40 sm:inline">{viewer.username}</span>
                      <button type="submit" className="uppercase hover:text-white">Sign out</button>
                    </form>
                  </>
                ) : (
                  <Link href="/login" className="hover:text-white">Sign in</Link>
                )}
              </nav>
            </div>
          </header>
          <Cameos layout={layout} />
          <CharacterDodge />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
          <footer className="border-t border-line py-5 text-center text-xs text-faint">
            No account needed. Posts are public and archived; signing in only lets you find your own.{" "}
            <Link href="/rules" className="underline hover:text-text">Rules</Link>
            {" · "}
            <Link href="/search" className="underline hover:text-text">Search</Link>
            <br />
            {aiConfigured()
              ? "Posts and images are screened by an AI service (Anthropic) to catch rule-breaking content."
              : "Images are checked on our server for explicit content before they're posted."}
          </footer>
        </div>
      </body>
      {trackAnalytics && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
