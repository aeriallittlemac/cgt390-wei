import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const sections = [
  {
    href: "/news",
    title: "News",
    blurb: "Game updates, patch notes, and dev blogs with banners and video.",
    phase: "Phase 1",
  },
  {
    href: "/board",
    title: "Board",
    blurb: "Anonymous message board. No account, no login, ever.",
    phase: "Phase 3",
  },
  {
    href: "/events",
    title: "Events",
    blurb: "Browse, register for, and manage favors the game team does for fans.",
    phase: "Phase 2",
  },
];

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">I Wanna Be — Community</h1>
        <p className="max-w-prose text-neutral-400">
          Everything around the game in one place: news, an anonymous board, and fan events.
        </p>
        <p className="text-sm text-neutral-500">
          {user ? (
            <>
              Signed in as {user.email} ·{" "}
              <Link href="/logout" className="underline">Sign out</Link>
            </>
          ) : (
            <>
              Not signed in ·{" "}
              <Link href="/login" className="underline">Sign in</Link>{" "}
              (needed only for Events)
            </>
          )}
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {sections.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="rounded-lg border border-neutral-800 p-5 transition-colors hover:border-neutral-600"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{s.title}</h2>
              <span className="text-xs text-neutral-600">{s.phase}</span>
            </div>
            <p className="mt-2 text-sm text-neutral-400">{s.blurb}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
