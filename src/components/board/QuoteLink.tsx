"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PublicPost } from "@/lib/board/format";
import { useThread } from "./threadContext";
import { PostCard } from "./PostCard";

// Cross-thread previews fetched once per page load.
const remoteCache = new Map<number, Promise<{ post: PublicPost; href: string } | null>>();

function fetchRemote(no: number) {
  let p = remoteCache.get(no);
  if (!p) {
    p = fetch(`/api/post/${no}`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    remoteCache.set(no, p);
  }
  return p;
}

type Preview = { x: number; y: number; post: PublicPost | null | "loading" };

/**
 * `>>123`. In-thread: anchor link + hover/focus preview. Elsewhere: /p/123
 * permalink + fetched preview. Inside a preview (`nested`), renders inert text
 * so previews don't stack.
 */
export function QuoteLink({ no, nested = false }: { no: number; nested?: boolean }) {
  const ctx = useThread();
  const [preview, setPreview] = useState<Preview | null>(null);
  const hovering = useRef(false);

  const local = ctx?.postsByNo.get(no);
  const label =
    `>>${no}` +
    (ctx && no === ctx.opNo ? " (OP)" : "") +
    (ctx?.own.has(no) ? " (You)" : "") +
    (!local ? " →" : "");

  if (nested) {
    return <span className="font-medium text-accent-alt">{label}</span>;
  }

  function show(el: HTMLElement) {
    hovering.current = true;
    const r = el.getBoundingClientRect();
    const pos = { x: r.left, y: r.bottom + 6 };
    if (local) return setPreview({ ...pos, post: local });
    setPreview({ ...pos, post: "loading" });
    void fetchRemote(no).then((res) => {
      if (hovering.current) setPreview({ ...pos, post: res?.post ?? null });
    });
  }
  function hide() {
    hovering.current = false;
    setPreview(null);
  }

  return (
    <>
      <a
        href={local ? `#p${no}` : `/p/${no}`}
        onClick={(e) => {
          if (local && ctx) {
            e.preventDefault();
            hide();
            ctx.jumpTo(no);
          }
        }}
        onMouseEnter={(e) => show(e.currentTarget)}
        onMouseLeave={hide}
        onFocus={(e) => show(e.currentTarget)}
        onBlur={hide}
        className="font-medium text-accent-alt underline decoration-dotted underline-offset-2 hover:decoration-solid"
      >
        {label}
      </a>
      {preview && typeof document !== "undefined" &&
        createPortal(<PreviewPopover {...preview} />, document.body)}
    </>
  );
}

function PreviewPopover({ x, y, post }: Preview) {
  // Keep inside the viewport horizontally; flip above if near the bottom.
  const width = Math.min(560, window.innerWidth - 16);
  const left = Math.max(8, Math.min(x, window.innerWidth - width - 8));
  const flip = y > window.innerHeight * 0.6;
  const style: React.CSSProperties = flip
    ? { left, bottom: window.innerHeight - y + 30, width }
    : { left, top: y, width };

  return (
    <div
      role="tooltip"
      style={style}
      className="pointer-events-none fixed z-50 rounded-lg border border-line bg-surface shadow-2xl shadow-black/40"
    >
      {post === "loading" ? (
        <p className="p-3 text-xs text-muted">Loading…</p>
      ) : post === null ? (
        <p className="p-3 text-xs text-danger">Post not found (deleted?)</p>
      ) : (
        <PostCard post={post} variant="preview" />
      )}
    </div>
  );
}
