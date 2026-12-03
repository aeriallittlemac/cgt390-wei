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
}: {
  no: number;
  deleted: boolean;
  isOp: boolean;
  hasImage?: boolean;
  imageBlocked?: boolean;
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
    const blockImage = hasImage && !imageBlocked && window.confirm(BLOCK_PROMPT);
    run(() => deletePost(no, { blockImage }));
  }

  function onBlock() {
    if (!window.confirm("Block this image from being posted again (exact and near-identical copies)?")) return;
    run(() => blockPostImage(no));
  }

  const neutral =
    "rounded border border-line px-2 py-1 text-xs font-medium text-muted hover:border-accent hover:text-text disabled:opacity-40";
  const danger =
    "rounded border border-danger/40 px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-40";

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex gap-1.5">
        {deleted && hasImage && !imageBlocked && (
          <button type="button" onClick={onBlock} disabled={pending} className={danger}>
            Block image
          </button>
        )}
        <button type="button" onClick={onDeleteOrRestore} disabled={pending} className={deleted ? neutral : danger}>
          {pending ? "…" : deleted ? "Restore" : isOp ? "Delete thread" : "Delete"}
        </button>
      </div>
      {hasImage && imageBlocked && <span className="text-[11px] text-faint">image blocked</span>}
      {error && <span className="text-[11px] text-danger">{error}</span>}
    </div>
  );
}
