"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { blockPostImage, deletePost, restorePost } from "@/app/board/mod-actions";

const BLOCK_PROMPT =
  "Also block this image from being posted again?\n\nOK = block it (exact and near-identical copies)\nCancel = just delete the post";

export function ModButton({
  no,
  deleted,
  isOp,
  hasImage = false,
  imageBlocked = false,
  canBlock = false,
}: {
  no: number;
  deleted: boolean;
  isOp: boolean;
  hasImage?: boolean;
  imageBlocked?: boolean;
  /** Admins only: the image blocklist. */
  canBlock?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await action();
      if (!res.ok) setError(res.error ?? "Something went wrong.");
      else router.refresh();
    });
  }

  function onDeleteOrRestore() {
    if (deleted) return run(() => restorePost(no));
    if (!window.confirm(isOp ? `Delete thread No.${no}?` : `Delete post No.${no}?`)) return;
    const blockImage = canBlock && hasImage && !imageBlocked && window.confirm(BLOCK_PROMPT);
    run(() => deletePost(no, { blockImage }));
  }

  function onBlock() {
    if (!window.confirm("Block this image from being posted again (exact and near-identical copies)?")) return;
    run(() => blockPostImage(no));
  }

  const neutral =
    "btn btn-sm";
  const danger =
    "btn-danger btn-sm";

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex gap-1.5">
        {canBlock && deleted && hasImage && !imageBlocked && (
          <button type="button" onClick={onBlock} disabled={pending} className={danger}>
            Block image
          </button>
        )}
        <button type="button" onClick={onDeleteOrRestore} disabled={pending} className={deleted ? neutral : danger}>
          {pending ? "…" : deleted ? "Restore" : isOp ? "Delete thread" : "Delete"}
        </button>
      </div>
      {hasImage && imageBlocked && <span className="text-xs text-faint">image blocked</span>}
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
