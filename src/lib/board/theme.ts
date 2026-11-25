import type { CSSProperties } from "react";
import type { BoardTheme } from "@/db/schema";

/**
 * Per-board identity. Spread onto the board's wrapper element:
 *   <div {...boardTheme(board.theme)}>
 * Sets --board-* vars; globals.css maps them onto --accent / --accent-alt,
 * picking the *Light variants under the light color scheme.
 */
export function boardTheme(theme: BoardTheme | null | undefined): {
  style: CSSProperties;
  "data-board-theme": "";
} {
  const style: Record<string, string> = {};
  if (theme?.accent) style["--board-accent"] = theme.accent;
  if (theme?.accentLight) style["--board-accent-light"] = theme.accentLight;
  if (theme?.accentAlt) style["--board-accent-alt"] = theme.accentAlt;
  if (theme?.accentAltLight) style["--board-accent-alt-light"] = theme.accentAltLight;
  return { style: style as CSSProperties, "data-board-theme": "" };
}
