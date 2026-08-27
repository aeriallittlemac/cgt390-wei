import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "I Wanna Be — Community",
    template: "%s · I Wanna Be",
  },
  description: "News, an anonymous board, and fan events for the video game I Wanna Be.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4">
          <header className="flex items-center justify-between border-b border-neutral-800 py-4">
            <Link href="/" className="font-bold tracking-tight">
              I Wanna Be
            </Link>
            <nav className="flex gap-4 text-sm text-neutral-400">
              <Link href="/news" className="hover:text-neutral-100">News</Link>
              <Link href="/board" className="hover:text-neutral-100">Board</Link>
              <Link href="/events" className="hover:text-neutral-100">Events</Link>
            </nav>
          </header>
          <main className="flex-1 py-8">{children}</main>
          <footer className="border-t border-neutral-800 py-6 text-xs text-neutral-500">
            I Wanna Be — community platform. Phase 0 scaffold.
          </footer>
        </div>
      </body>
    </html>
  );
}
