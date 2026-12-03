"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePost, restorePost } from "@/app/board/mod-actions";

export function ModButton({ no, deleted, isOp }: { no: number; deleted: boolean; isOp: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run() {
    if (!deleted && !window.confirm(isOp ? `Delete thread No.${no}?` : `Delete post No.${no}?`)) return;
    setError(null);
    start(async () => {
      const res = await (deleted ? restorePost(no) : deletePost(no));
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className={
          deleted
            ? "rounded border border-line px-2 py-1 text-xs font-medium text-muted hover:border-accent hover:text-text disabled:opacity-40"
            : "rounded border border-danger/40 px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-40"
        }
      >
        {pending ? "…" : deleted ? "Restore" : isOp ? "Delete thread" : "Delete"}
      </button>
      {error && <span className="text-[11px] text-danger">{error}</span>}
    </div>
  );
}
