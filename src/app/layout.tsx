import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "I Wanna Be Board",
    template: "%s · I Wanna Be Board",
  },
  description: "Anonymous imageboard for the I Wanna Be community. No account needed.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
              <Link href="/" className="font-bold tracking-tight">
                I Wanna Be <span className="text-accent">Board</span>
              </Link>
              <nav className="flex gap-4 text-sm text-muted">
                <Link href="/" className="hover:text-text">Boards</Link>
                <span className="cursor-not-allowed text-faint" title="Milestone 3">
                  Archive
                </span>
              </nav>
            </div>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
          <footer className="border-t border-line py-5 text-center text-xs text-faint">
            No account needed. Posts are public and archived.
          </footer>
        </div>
      </body>
    </html>
  );
}
