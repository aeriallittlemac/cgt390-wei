"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { unblockImage } from "@/app/board/mod-actions";
import type { BlockedImage } from "@/lib/board/queries";
import { RelativeTime } from "@/components/board/RelativeTime";

export function BlockedImageList({ images }: { images: BlockedImage[] }) {
  if (images.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
        No blocked images. When you delete a post with an image, you&apos;ll be asked whether to block it.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {images.map((img) => (
        <Row key={img.id} img={img} />
      ))}
    </ul>
  );
}

function Row({ img }: { img: BlockedImage }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function unblock() {
    if (!window.confirm("Unblock this image? It can be posted again.")) return;
    setError(null);
    start(async () => {
      const res = await unblockImage(img.id);
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <li className="flex flex-wrap items-start gap-4 p-3 text-sm">
      <div className="w-20 shrink-0">
        {img.thumbUrl && shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img.thumbUrl} alt="Blocked image" className="max-h-20 max-w-20 rounded" />
        ) : img.thumbUrl ? (
          <button
            type="button"
            onClick={() => setShown(true)}
            className="h-16 w-20 rounded border border-dashed border-line text-[11px] text-faint hover:text-text"
          >
            Show
          </button>
        ) : (
          <span className="text-[11px] text-faint">no preview</span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1 text-xs text-faint">
        <p>
          {img.sourceNo ? (
            <>
              From <span className="font-mono text-muted">/{img.boardSlug}/ No.{img.sourceNo}</span>
            </>
          ) : (
            "Source post no longer exists"
          )}
          {img.blockedBy && <> · blocked by {img.blockedBy}</>} · <RelativeTime iso={img.createdAt} />
        </p>
        <p>
          {img.hitCount === 0 ? (
            "No re-upload attempts yet"
          ) : (
            <>
              Stopped <b className="text-text">{img.hitCount}</b> re-upload{img.hitCount === 1 ? "" : "s"}
              {img.lastHitAt && <>, last <RelativeTime iso={img.lastHitAt} /></>}
            </>
          )}
        </p>
        {img.exactOnly && (
          <p title="Nearly blank or solid-color images look alike, so only exact copies are blocked.">
            Exact copies only (image is too plain for similarity matching)
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <button
          type="button"
          onClick={unblock}
          disabled={pending}
          className="rounded border border-line px-2 py-1 text-xs font-medium text-muted hover:border-accent hover:text-text disabled:opacity-40"
        >
          {pending ? "…" : "Unblock"}
        </button>
        {error && <span className="text-[11px] text-danger">{error}</span>}
      </div>
    </li>
  );
}
