import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ARCHIVE_AFTER_DAYS, archiveStale, getArchive, getBoard } from "@/lib/board/queries";
import { boardTheme } from "@/lib/board/theme";
import { RelativeTime } from "@/components/board/RelativeTime";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const board = await getBoard((await params).slug);
  return {
    title: board ? `/${board.slug}/ archive` : "Board not found",
    description: board ? `Read-only archive of older ${board.name} threads on the I Wanna Be Board.` : undefined,
  };
}

export default async function ArchivePage({ params }: Props) {
  const board = await getBoard((await params).slug);
  if (!board) notFound();
  // Opening the catalog archives stale threads; here it only needs to happen eventually.
  after(() => archiveStale(board.id));
  const threads = await getArchive(board.id);

  return (
    <div {...boardTheme(board.theme)} className="space-y-5">
      <nav className="flex flex-wrap items-center gap-2">
        <Link href={`/board/${board.slug}`} className="btn btn-sm">← /{board.slug}/ catalog</Link>
      </nav>
      <header className="space-y-1">
        <p className="font-mono text-sm text-accent">/{board.slug}/</p>
        <h1 className="text-2xl uppercase">{board.name} archive</h1>
        <p className="max-w-prose text-sm text-muted">
          Threads land here after {ARCHIVE_AFTER_DAYS} days without a bump, or when the board is full.
          They&apos;re read-only but stay searchable.
        </p>
      </header>

      <form action="/search" role="search" className="tbox-thin flex flex-wrap gap-2 p-3">
        <input type="hidden" name="board" value={board.slug} />
        <input type="hidden" name="scope" value="archived" />
        <input
          type="search"
          name="q"
          placeholder={`Search the /${board.slug}/ archive`}
          aria-label={`Search the /${board.slug}/ archive`}
          className="field min-w-0 flex-1"
        />
        <button type="submit" className="btn">Search</button>
      </form>

      {threads.length === 0 ? (
        <p className="tbox p-6 text-center text-sm text-muted">Nothing archived yet.</p>
      ) : (
        <ul className="tbox divide-y divide-line overflow-hidden">
          {threads.map((t) => (
            <li key={t.opNo}>
              <Link
                href={`/board/${board.slug}/thread/${t.opNo}`}
                className="flex items-center gap-3 p-3 transition-colors hover:bg-white/5"
              >
                {t.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.thumbUrl} alt="" className="h-12 w-12 shrink-0 rounded border border-white/40 object-cover" />
                ) : (
                  <span aria-hidden className="h-12 w-12 shrink-0 rounded border border-white/20" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-pixel text-sm uppercase">
                    {t.subject || t.opBody.split("\n")[0] || `Thread No.${t.opNo}`}
                  </p>
                  <p className="flex flex-wrap gap-x-3 font-mono text-[0.68rem] text-faint">
                    <span>No.{t.opNo}</span>
                    <span>{t.replyCount} replies</span>
                    {t.tags.map((tg) => (
                      <span key={tg}>#{tg}</span>
                    ))}
                    <span>archived <RelativeTime iso={t.archivedAt} /></span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
