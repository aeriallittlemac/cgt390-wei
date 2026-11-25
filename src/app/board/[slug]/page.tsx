import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBoard, getCatalog } from "@/lib/board/queries";
import { boardTheme } from "@/lib/board/theme";
import { CatalogCard } from "@/components/board/CatalogCard";
import { NewThreadForm } from "@/components/board/NewThreadForm";
import { TagFilter } from "@/components/board/TagFilter";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tag?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const board = await getBoard((await params).slug);
  if (!board) return { title: "Board not found" };
  const tag = activeTag((await searchParams).tag, board.allowedTags);
  return { title: `/${board.slug}/ ${board.name}${tag ? ` · ${tag}` : ""}` };
}

/** Only tags this board actually offers; anything else means "no filter". */
function activeTag(raw: string | string[] | undefined, allowed: string[]): string | null {
  const t = Array.isArray(raw) ? raw[0] : raw;
  return t && allowed.includes(t) ? t : null;
}

export default async function CatalogPage({ params, searchParams }: Props) {
  const board = await getBoard((await params).slug);
  if (!board) notFound();
  const tag = activeTag((await searchParams).tag, board.allowedTags);

  // The live catalog is capped at thread_limit (150), so filtering and
  // counting in memory is cheap and keeps the counts consistent with the grid.
  const all = await getCatalog(board.id);
  const counts = new Map<string, number>();
  for (const t of all) for (const tg of t.tags) counts.set(tg, (counts.get(tg) ?? 0) + 1);
  const threads = tag ? all.filter((t) => t.tags.includes(tag)) : all;

  return (
    <div {...boardTheme(board.theme)} className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-accent">/{board.slug}/</p>
          <h1 className="text-3xl font-bold tracking-tight">{board.name}</h1>
          <p className="mt-1 max-w-prose text-sm text-muted">{board.description}</p>
        </div>
        <p className="text-xs text-faint">
          {threads.length} live thread{threads.length === 1 ? "" : "s"}
          {tag && <> tagged <span className="text-text">{tag}</span></>} · sorted by last bump
        </p>
      </header>

      <NewThreadForm board={board.slug} tags={board.allowedTags} defaultTag={tag ?? ""} />

      <TagFilter board={board.slug} tags={board.allowedTags} counts={counts} total={all.length} active={tag} />

      {threads.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-10 text-center text-muted">
          {tag ? (
            <>
              No live threads tagged <b className="text-text">{tag}</b>.{" "}
              <Link href={`/board/${board.slug}`} className="text-accent underline">Show all threads</Link>
            </>
          ) : (
            "No threads yet. Start the first one."
          )}
        </p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-4">
          {threads.map((t) => (
            <li key={t.opNo}>
              <CatalogCard board={board.slug} thread={t} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
