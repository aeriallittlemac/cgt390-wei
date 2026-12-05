"use client";

import { useState } from "react";
import { formatBytes, type PublicPost } from "@/lib/board/format";
import { PostBody } from "./PostBody";
import { QuoteLink } from "./QuoteLink";
import { RelativeTime } from "./RelativeTime";
import { ReportButton } from "./ReportButton";
import { useThread } from "./threadContext";

type Variant = "op" | "reply" | "preview";

export function PostCard({
  post,
  variant,
  backlinks = [],
  highlighted = false,
}: {
  post: PublicPost;
  variant: Variant;
  backlinks?: number[];
  highlighted?: boolean;
}) {
  const ctx = useThread();
  const preview = variant === "preview";
  const [expanded, setExpanded] = useState(false);
  const isOwn = ctx?.own.has(post.no) ?? false;

  return (
    <article
      id={preview ? undefined : `p${post.no}`}
      className={[
        "flow-root rounded-lg p-3",
        variant === "reply" ? "border border-line bg-surface" : "",
        variant === "op" ? "bg-transparent px-0" : "",
        highlighted ? "post-highlight" : "",
      ].join(" ")}
    >
      <header className="mb-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
        <span className="font-semibold text-accent-alt">{post.name}</span>
        {post.tripcode && <span className="font-mono text-faint">{post.tripcode}</span>}
        {post.isDev && (
          <span
            className="rounded bg-dev/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-dev"
            title="Verified developer tripcode"
          >
            ✓ {post.devLabel ?? "DEV"}
          </span>
        )}
        {isOwn && <span className="text-faint">(You)</span>}
        <RelativeTime iso={post.createdAt} className="text-faint" />
        {preview || !ctx ? (
          <span className="font-mono text-muted">No.{post.no}</span>
        ) : (
          <span className="font-mono text-muted">
            <a href={`#p${post.no}`} onClick={(e) => { e.preventDefault(); ctx.jumpTo(post.no); }} className="hover:text-text">
              No.
            </a>
            <button
              type="button"
              onClick={() => ctx.quote(post.no)}
              title="Reply to this post"
              className="hover:text-accent"
            >
              {post.no}
            </button>
          </span>
        )}
        {!preview && ctx && (
          <span className={ctx.moderate ? "" : "ml-auto"}>
            <ReportButton no={post.no} />
          </span>
        )}
        {!preview && ctx?.moderate && (
          <button
            type="button"
            onClick={() => ctx.moderate!.remove(post.no)}
            disabled={ctx.moderate.busy !== null}
            title={post.isOp ? "Delete this thread (admins only)" : "Delete this post (admins only)"}
            className="ml-auto rounded border border-danger/40 px-1.5 py-0.5 text-[10px] font-semibold text-danger hover:bg-danger/10 disabled:opacity-40"
          >
            {ctx.moderate.busy === post.no ? "Deleting…" : post.isOp ? "Delete thread" : "Delete"}
          </button>
        )}
      </header>

      {post.imageHeld && (
        <div
          className={`${preview ? "h-16 w-20" : "h-32 w-40"} float-left mb-1 mr-4 grid place-items-center rounded border border-dashed border-line p-2 text-center text-[11px] text-faint`}
        >
          Image held for review
        </div>
      )}

      {post.image && (
        <figure className={expanded ? "mb-2" : "float-left mb-1 mr-4"}>
          <figcaption className="mb-1 max-w-[250px] truncate text-[11px] text-faint">
            <a href={post.image.url} target="_blank" rel="noreferrer" className="hover:text-text">
              {post.image.name}
            </a>{" "}
            ({formatBytes(post.image.size)}, {post.image.width}×{post.image.height})
          </figcaption>
          <button
            type="button"
            disabled={preview}
            onClick={() => setExpanded((v) => !v)}
            className="block cursor-zoom-in disabled:cursor-default"
            aria-label={expanded ? "Collapse image" : "Expand image"}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={expanded ? post.image.url : post.image.thumbUrl}
              alt={post.image.name}
              loading="lazy"
              className={
                expanded
                  ? "max-h-[85vh] max-w-full cursor-zoom-out rounded"
                  : preview
                    ? "max-h-32 max-w-32 rounded"
                    : "max-h-[250px] max-w-[250px] rounded"
              }
            />
          </button>
        </figure>
      )}

      <PostBody body={post.body} nested={preview} />

      {backlinks.length > 0 && !preview && (
        <footer className="clear-both mt-2 flex flex-wrap gap-x-2 text-xs text-faint">
          <span>Replies:</span>
          {backlinks.map((n) => (
            <QuoteLink key={n} no={n} />
          ))}
        </footer>
      )}
    </article>
  );
}
