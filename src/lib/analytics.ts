import { sendGAEvent } from "@next/third-parties/google";

/**
 * GA4 custom events (browser only). GA is loaded on the production deploy only;
 * elsewhere events just go to window.__iwbEvents, so tests can check them.
 *
 * Events (mark the important ones as "key events" in GA4 → Admin → Events):
 *   featured_click   home page Trending box        board, thread
 *   board_click      home page board card          board, position
 *   post_created     new thread or reply posted    board, thread, tag, kind, has_image
 *   search           text search                   search_term, board, results
 *   image_search     search by image               results
 *   ask_archive      question to the archive bot   answered, sources
 */
type Params = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    __iwbEvents?: { name: string; params: Params }[];
  }
}

export function track(name: string, params: Params = {}) {
  if (typeof window === "undefined") return;
  (window.__iwbEvents ??= []).push({ name, params });
  if (window.dataLayer) sendGAEvent("event", name, params);
}
