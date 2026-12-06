import Link from "next/link";
import type { ListedPost } from "@/lib/board/queries";
import { RelativeTime } from "@/components/board/RelativeTime";
import { ModButton } from "./ModButton";

type Row = ListedPost & { deletedBy?: string | null };

/** Post rows for My posts and the admin page. `mod` adds delete/restore buttons. */
export function PostList({
  posts,
  mod,
  canBlock = false,
  empty,
}: {
  posts: Row[];
  mod?: boolean;
  canBlock?: boolean;
  empty: string;
}) {
  if (posts.length === 0) {
    return <p className="tbox p-8 text-center text-sm text-muted">{empty}</p>;
  }
  return (
    <ul className="tbox divide-y divide-line overflow-hidden">
      {posts.map((p) => {
        const removed = Boolean(p.deletedAt) || p.threadGone;
        const href = `/board/${p.boardSlug}/thread/${p.opNo}#p${p.no}`;
        const excerpt = p.body.trim() || (p.hasImage ? "[image]" : p.subject || "(empty)");
        return (
          <li key={p.no} className="flex flex-wrap items-start gap-x-4 gap-y-1 p-3 text-sm">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-faint">
                <span className="font-mono text-accent">/{p.boardSlug}/</span>
                {removed ? (
                  <span className="font-mono text-muted">No.{p.no}</span>
                ) : (
                  <Link href={href} className="font-mono text-muted hover:text-text">
                    No.{p.no}
                  </Link>
                )}
                <span>{p.isOp ? "started thread" : "reply in"}</span>
                <span className="truncate text-muted">{p.subject || `No.${p.opNo}`}</span>
                <RelativeTime iso={p.createdAt} />
                {p.deletedAt ? (
                  <span className="rounded bg-danger/15 px-1.5 text-danger">
                    removed{p.deletedBy ? ` by ${p.deletedBy}` : " by a moderator"}
                  </span>
                ) : p.threadGone ? (
                  <span className="rounded bg-danger/15 px-1.5 text-danger">thread removed</span>
                ) : null}
              </div>
              <p className={`line-clamp-2 break-words ${removed ? "text-faint line-through" : ""}`}>{excerpt}</p>
            </div>
            {mod && (
              <ModButton
                no={p.no}
                deleted={Boolean(p.deletedAt)}
                isOp={p.isOp}
                hasImage={p.hasImage}
                imageBlocked={p.imageBlocked}
                canBlock={canBlock}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
