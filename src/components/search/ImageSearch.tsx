"use client";

import { useActionState, useEffect } from "react";
import { searchImage, type ImageSearchState } from "@/app/search/actions";
import { track } from "@/lib/analytics";
import { SearchResults } from "./SearchResults";

const initial: ImageSearchState = { ok: false, nonce: 0 };

/** Upload a picture to find the threads it was posted in (nothing is stored). */
export function ImageSearch({ board, scope }: { board: string; scope: string }) {
  const [state, action, pending] = useActionState(searchImage, initial);

  useEffect(() => {
    if (state.ok) track("image_search", { results: state.hits?.length ?? 0 });
  }, [state]);

  return (
    <div className="space-y-3">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="board" value={board} />
        <input type="hidden" name="scope" value={scope} />
        <input
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/gif,image/webp"
          required
          aria-label="Image to search for"
          className="field max-w-full flex-1 text-sm file:mr-3 file:border-0 file:bg-panel-edge file:px-2 file:py-1 file:text-white"
        />
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Searching…" : "Find image"}
        </button>
      </form>
      {state.error && <p className="text-sm text-danger" role="alert">{state.error}</p>}
      {state.ok && state.hits && (
        <SearchResults hits={state.hits} empty="No posts with that image (or a close copy of it)." />
      )}
    </div>
  );
}
