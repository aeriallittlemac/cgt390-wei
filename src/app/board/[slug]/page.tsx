import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ARCHIVE_AFTER_DAYS, archiveStale, getBoard, getCatalog } from "@/lib/board/queries";
import { boardRules } from "@/lib/moderation/rules";
import { boardTheme } from "@/lib/board/theme";
import { CatalogCard } from "@/components/board/CatalogCard";
import { NewThreadForm } from "@/components/board/NewThreadForm";
import { TagFilter } from "@/components/board/TagFilter";
import { RoomBanner } from "@/components/game/RoomBanner";
import { Dialogue } from "@/components/game/Dialogue";
import { randomCharacter, type RoomKey } from "@/components/game/characters";
import { getLayout } from "@/lib/site/layout";

// Which of the game's halls pans behind each board's title.
const BOARD_ROOM: Record<string, RoomKey> = { lore: "3f", fanart: "1f", speedrun: "1f" };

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
  // Stale threads move to the archive whenever the catalog is opened (no cron needed).
  // That runs alongside the catalog query; threads it archives are dropped here too.
  const [, catalog, layout] = await Promise.all([archiveStale(board.id), getCatalog(board.id), getLayout()]);
  const staleBefore = Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000;
  const all = catalog.filter((t) => t.isPinned || Date.parse(t.lastBumpedAt) >= staleBefore);
  const counts = new Map<string, number>();
  for (const t of all) for (const tg of t.tags) counts.set(tg, (counts.get(tg) ?? 0) + 1);
  const threads = tag ? all.filter((t) => t.tags.includes(tag)) : all;

  return (
    <div {...boardTheme(board.theme)} className="expr-scope space-y-6">
      <header>
        <RoomBanner room={BOARD_ROOM[board.slug] ?? "1f"} c={randomCharacter([], { withAlt: true })} slot={layout.banner}>
          <p className="font-mono text-sm text-accent">/{board.slug}/</p>
          <h1 className="font-pixel pixel-outline mt-1 text-2xl uppercase sm:text-4xl">{board.name}</h1>
          <p className="mt-2 max-w-prose text-sm text-white/85">{board.description}</p>
          <p className="mt-3 text-xs text-white/60">
            {threads.length} live thread{threads.length === 1 ? "" : "s"}
            {tag && <> tagged <span className="text-white">{tag}</span></>} · sorted by last bump
          </p>
        </RoomBanner>
      </header>

      <NewThreadForm board={board.slug} tags={board.allowedTags} defaultTag={tag ?? ""} />

      <div className="flex flex-wrap items-start gap-2">
        <details className="tbox-thin group min-w-0 flex-1 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-pixel text-xs uppercase text-muted group-open:text-text">
            Board rules
          </summary>
          <p className="mt-2 text-muted">{boardRules(board.slug)}</p>
          <p className="mt-1 text-muted">
            Site-wide: nothing sexual involving minors, no porn, gore, doxxing, hate, harassment or
            spam. Use Report on anything that breaks them.{" "}
            <Link href="/rules" className="text-accent underline">All rules</Link>
          </p>
        </details>
        <Link href={`/board/${board.slug}/archive`} className="btn btn-sm">Archive</Link>
        <Link href={`/search?board=${board.slug}`} className="btn btn-sm">Search</Link>
      </div>

      <TagFilter board={board.slug} tags={board.allowedTags} counts={counts} total={all.length} active={tag} />

      {threads.length === 0 ? (
        <div className="py-6">
          <Dialogue c={randomCharacter()} slot={layout.dialogue}>
            {tag ? (
              <>
                No live threads tagged <b>{tag}</b>.{" "}
                <Link href={`/board/${board.slug}`} className="text-[#b9d3f7] underline">Show all threads</Link>
              </>
            ) : (
              "No threads yet. Start the first one."
            )}
          </Dialogue>
        </div>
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
