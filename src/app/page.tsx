import Link from "next/link";
import { listBoards } from "@/lib/board/queries";
import { boardTheme } from "@/lib/board/theme";
import { RelativeTime } from "@/components/board/RelativeTime";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const boards = await listBoards();

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Boards</h1>
        <p className="max-w-prose text-muted">
          Anonymous, image-first threads about I Wanna Be. No sign-up. Everything is
          archived and searchable, so last week&rsquo;s answer is still here next week.
        </p>
      </section>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {boards.map((b) => (
          <li key={b.slug} {...boardTheme(b.theme)}>
            <Link
              href={`/board/${b.slug}`}
              className="group block h-full rounded-xl border border-line bg-surface p-5 transition-colors hover:border-accent"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-semibold">{b.name}</h2>
                <span className="font-mono text-sm text-accent">/{b.slug}/</span>
              </div>
              <p className="mt-2 text-sm text-muted">{b.description}</p>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <Stat label="threads" value={b.threadCount} />
                <Stat label="posts" value={b.postCount} />
                <Stat label="today" value={b.postsToday} />
              </dl>
              <p className="mt-3 text-xs text-faint">
                {b.lastBump ? (
                  <>Last bump <RelativeTime iso={new Date(b.lastBump).toISOString()} /></>
                ) : (
                  "No threads yet"
                )}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-surface-2 px-2 py-1.5">
      <dt className="text-faint">{label}</dt>
      <dd className="font-mono text-sm text-text">{value}</dd>
    </div>
  );
}
