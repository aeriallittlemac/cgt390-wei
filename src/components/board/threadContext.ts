"use client";

import { createContext, useContext } from "react";
import type { PublicPost } from "@/lib/board/format";

export type ThreadCtx = {
  opNo: number;
  postsByNo: Map<number, PublicPost>;
  own: Set<number>;
  /** Jump to an in-thread post (scroll + highlight). */
  jumpTo: (no: number) => void;
  /** Open the reply box under `no` and add `>>no` to the draft. */
  quote: (no: number) => void;
  /** Set only for admins: soft-delete a post (asks for confirmation). */
  moderate?: { remove: (no: number) => void; busy: number | null };
};

export const ThreadContext = createContext<ThreadCtx | null>(null);

export function useThread(): ThreadCtx | null {
  return useContext(ThreadContext);
}
