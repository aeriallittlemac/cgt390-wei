import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getBoard, getOwnPostNos, getPostLocation, getThreadByOpNo } from "@/lib/board/queries";
import { getViewer } from "@/lib/auth/session";
import { boardTheme } from "@/lib/board/theme";
import { ThreadView } from "@/components/board/ThreadView";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://cgt390-wei.vercel.app";

type Props = { params: Promise<{ slug: string; no: string }> };

function parseNo(raw: string): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, no } = await params;
  const board = await getBoard(slug);
  const opNo = parseNo(no);
  if (!board || !opNo) return { title: "Thread not found" };
  const thread = await getThreadByOpNo(board.id, opNo);
  if (!thread) return { title: "Thread not found" };
  const op = thread.posts[0];
  const title = thread.subject || op?.body.slice(0, 60) || `Thread ${opNo}`;
  return {
    title: `${title} - /${board.slug}/`,
    description: op?.body.slice(0, 160),
    alternates: { canonical: `/board/${board.slug}/thread/${opNo}` },
  };
}

export default async function ThreadPage({ params }: Props) {
  const { slug, no } = await params;
  const opNo = parseNo(no);
  const board = await getBoard(slug);
  if (!board || !opNo) notFound();

  const [thread, viewer] = await Promise.all([getThreadByOpNo(board.id, opNo), getViewer()]);
  if (!thread) {
    // A reply number (or a post on another board) → send to its real thread.
    const loc = await getPostLocation(opNo);
    if (loc) redirect(`/board/${loc.boardSlug}/thread/${loc.opNo}#p${opNo}`);
    notFound();
  }

  // Structured data so search engines and AI answer engines can read the thread
  // as a forum discussion. Posts are anonymous, so no author names.
  const op = thread.posts[0];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: (thread.subject || op?.body || "Thread " + opNo).slice(0, 110),
    text: op?.body.slice(0, 500),
    datePublished: op?.createdAt,
    url: `${SITE}/board/${board.slug}/thread/${opNo}`,
    author: { "@type": "Person", name: "Anonymous" },
    interactionStatistic: {
      "@type": "InteractionCounter",
      interactionType: "https://schema.org/CommentAction",
      userInteractionCount: thread.replyCount,
    },
    isPartOf: { "@type": "WebPage", name: board.name, url: `${SITE}/board/${board.slug}` },
  };

  return (
    <div {...boardTheme(board.theme)} className="space-y-4">
      <script
        type="application/ld+json"
        // JSON.stringify output with "<" escaped, so post text can't close the tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted">
        <Link href={`/board/${board.slug}`} className="btn btn-sm">
          ← /{board.slug}/ catalog
        </Link>
      </nav>

      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-xl uppercase sm:text-2xl">
          {thread.subject || <span className="text-muted">Thread No.{opNo}</span>}
        </h1>
        <div className="flex items-center gap-2 text-xs text-faint">
          {thread.tags.map((t) => (
            <Link
              key={t}
              href={`/board/${board.slug}?tag=${encodeURIComponent(t)}`}
              title={`More threads tagged ${t}`}
              className="btn btn-sm"
            >
              {t}
            </Link>
          ))}
          {thread.isPinned && <span className="text-accent">Pinned</span>}
          {thread.isLocked && <span className="text-danger">Locked</span>}
          {thread.isArchived && <span className="text-danger">Archived</span>}
        </div>
      </header>

      <ThreadView
        board={board.slug}
        opNo={opNo}
        posts={thread.posts}
        replyCount={thread.replyCount}
        imageCount={thread.imageCount}
        closed={thread.isLocked || thread.isArchived}
        closedReason={thread.isArchived ? "archived" : thread.isLocked ? "locked" : null}
        bumpLimitReached={thread.replyCount >= board.bumpLimit}
        ownNos={viewer ? await getOwnPostNos(thread.id, viewer.id) : []}
        canModerate={viewer?.isMod ?? false}
        canBlock={viewer?.isAdmin ?? false}
        tag={thread.tags[0] ?? null}
      />
    </div>
  );
}
