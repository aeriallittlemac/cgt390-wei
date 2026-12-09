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
        "flow-root",
        variant === "reply" ? "tbox-thin p-3" : "",
        variant === "op" ? "tbox p-4" : "",
        variant === "preview" ? "p-3" : "",
        highlighted ? "post-highlight" : "",
      ].join(" ")}
    >
      <header className="mb-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
        <span className="tbox-tag">{post.name}</span>
        {post.tripcode && <span className="font-mono text-faint">{post.tripcode}</span>}
        {post.isDev && (
          <span
            className="font-pixel rounded bg-dev/20 px-1.5 py-0.5 text-[0.65rem] text-dev"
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
            <a href={`#p${post.no}`} onClick={(e) => { e.preventDefault(); ctx.jumpTo(post.no); }} className="inline-flex min-h-6 items-center hover:text-text">
              No.
            </a>
            <button
              type="button"
              onClick={() => ctx.quote(post.no)}
              title="Reply to this post"
              aria-label={`Reply to post ${post.no}`}
              className="inline-flex min-h-6 min-w-6 items-center justify-center hover:text-accent"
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
            className="btn-danger btn-sm ml-auto"
          >
            {ctx.moderate.busy === post.no ? "Deleting…" : post.isOp ? "Delete thread" : "Delete"}
          </button>
        )}
      </header>

      {post.imageHeld && (
        <div
          className={`${preview ? "h-16 w-20 float-left mr-4" : "h-32 w-40 sm:float-left sm:mr-4"} mb-1 grid place-items-center rounded border-2 border-dashed border-line p-2 text-center text-xs text-faint`}
        >
          Image held for review
        </div>
      )}

      {post.image && (
        <figure className={expanded ? "mb-2" : preview ? "float-left mb-1 mr-4" : "mb-2 sm:float-left sm:mb-1 sm:mr-4"}>
          <figcaption className="mb-1 max-w-[250px] truncate text-xs text-faint">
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
              decoding="async"
              // Real dimensions let the browser reserve the box before the image loads (no layout shift / CLS).
              width={post.image.width || undefined}
              height={post.image.height || undefined}
              className={
                expanded
                  ? "h-auto max-h-[85vh] w-auto max-w-full cursor-zoom-out rounded"
                  : preview
                    ? "h-auto max-h-32 w-auto max-w-32 rounded"
                    : "h-auto max-h-[250px] w-auto max-w-full rounded sm:max-w-[250px]"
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
