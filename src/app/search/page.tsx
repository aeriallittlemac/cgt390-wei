import type { Metadata } from "next";
import Link from "next/link";
import { listBoards, searchPosts, type SearchScope } from "@/lib/board/queries";
import { SearchResults } from "@/components/search/SearchResults";
import { ImageSearch } from "@/components/search/ImageSearch";
import { TrackOnce } from "@/components/Tracked";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ q?: string; board?: string; tag?: string; scope?: string }>;
};

const SCOPES: { value: SearchScope; label: string }[] = [
  { value: "all", label: "Live + archived" },
  { value: "live", label: "Live threads" },
  { value: "archived", label: "Archive only" },
];

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = (await searchParams).q?.trim();
  return {
    title: q ? `Search: ${q.slice(0, 60)}` : "Search",
    description: "Search every post and thread title on the I Wanna Be Board, live and archived, or search by image.",
    // Result pages for arbitrary queries are thin duplicates; keep only the empty search page indexable.
    ...(q ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const boards = await listBoards();
  const q = (sp.q ?? "").trim().slice(0, 200);
  const board = boards.some((b) => b.slug === sp.board) ? sp.board! : "";
  const allTags = [...new Set(boards.filter((b) => !board || b.slug === board).flatMap((b) => b.allowedTags))];
  const tag = sp.tag && allTags.includes(sp.tag) ? sp.tag : "";
  const scope: SearchScope = SCOPES.some((s) => s.value === sp.scope) ? (sp.scope as SearchScope) : "all";

  const hits = q ? await searchPosts(q, { board: board || null, tag: tag || null, scope }) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl uppercase">Search</h1>
        <p className="text-sm text-muted">
          Search every post and thread title, including the archive. Use{" "}
          <code className="font-mono text-text">&quot;quotes&quot;</code> for a phrase,{" "}
          <code className="font-mono text-text">-word</code> to leave a word out,{" "}
          <code className="font-mono text-text">or</code> for either. Or{" "}
          <Link href="/ask" className="text-accent underline">ask the archive</Link> a question.
        </p>
      </header>

      <form action="/search" className="tbox space-y-3 p-4" role="search">
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="e.g. secret ending, &quot;spike jump&quot;"
            aria-label="Search posts"
            className="field min-w-0 flex-1"
            autoFocus={!q}
          />
          <button type="submit" className="btn-primary">Search</button>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <label className="flex items-center gap-1.5">
            <span className="font-pixel text-xs uppercase text-muted">Board</span>
            <select name="board" defaultValue={board} className="field py-1">
              <option value="">All boards</option>
              {boards.map((b) => (
                <option key={b.slug} value={b.slug}>/{b.slug}/ {b.name}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <span className="font-pixel text-xs uppercase text-muted">Tag</span>
            <select name="tag" defaultValue={tag} className="field py-1">
              <option value="">Any tag</option>
              {allTags.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <span className="font-pixel text-xs uppercase text-muted">Where</span>
            <select name="scope" defaultValue={scope} className="field py-1">
              {SCOPES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
      </form>

      {hits && (
        <section className="space-y-3" aria-live="polite">
          <TrackOnce event="search" params={{ search_term: q, board: board || "all", tag: tag || null, results: hits.length }} />
          <h2 className="font-pixel text-sm uppercase text-muted">
            {hits.length === 50 ? "Top 50 results" : `${hits.length} result${hits.length === 1 ? "" : "s"}`}
          </h2>
          <SearchResults hits={hits} empty="Nothing matched. Try fewer or different words, or search all boards." />
        </section>
      )}

      <section className="tbox-thin space-y-3 p-4">
        <div>
          <h2 className="font-pixel text-sm uppercase">Search by image</h2>
          <p className="text-xs text-muted">
            Find where a picture was posted, including resized, re-saved, or mirrored copies. Your
            image isn&apos;t stored. Uses the board and &quot;where&quot; filters above.
          </p>
        </div>
        <ImageSearch board={board} scope={scope} />
      </section>
    </div>
  );
}
