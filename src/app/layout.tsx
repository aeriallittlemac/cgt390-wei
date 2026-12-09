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
  description:
    "Anonymous message board for players of the indie game I Wanna Be: tips, secrets, speedruns, and fan art. No account needed.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://cgt390-wei.vercel.app"),
  openGraph: { siteName: "I Wanna Be Board", type: "website" },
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
        <a href="#main" className="skip-link">Skip to content</a>
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 border-b-[3px] border-panel-edge bg-panel/95 text-white backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
              <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="I Wanna Be Board home">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/game/logo.png" alt="" width={72} height={40} className="h-10 w-auto" />
                <span className="font-pixel hidden text-sm uppercase text-white/90 sm:inline">Board</span>
              </Link>
              <nav aria-label="Main" className="site-nav font-pixel flex flex-wrap items-center justify-end gap-x-4 text-xs uppercase text-white/80">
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
                      <span className="hidden normal-case text-white/60 sm:inline">{viewer.username}</span>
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
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none">{children}</main>
          <footer className="border-t border-line py-5 text-center text-xs text-faint">
            No account needed. Posts are public and archived; signing in only lets you find your own.{" "}
            <Link href="/rules" className="underline hover:text-text">Rules</Link>
            {" · "}
            <Link href="/search" className="underline hover:text-text">Search</Link>
            <br />
            {aiConfigured()
              ? "Posts and images are screened by an AI service (Anthropic) to catch rule-breaking content."
              : "Images are checked on our server for explicit content, and posts pass a word filter, before they go up."}
          </footer>
        </div>
      </body>
      {trackAnalytics && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
