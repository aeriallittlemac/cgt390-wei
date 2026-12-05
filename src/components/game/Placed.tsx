import { PORTRAIT_H, type Character } from "./characters";
import type { Frame, Slot } from "./layout";

/** CSS length for a design-px value in a frame: plain px, or scaled with the frame's width. */
export function unit(n: number, frame: Pick<Frame, "w" | "scaled">): string {
  return frame.scaled ? `calc(${n} * 100cqw / ${frame.w})` : `${n}px`;
}

/**
 * A character placed in a frame per its layout slot. The frame element must be
 * `position: relative` (and `@container` for scaled frames). Slides in from the slot's side.
 */
export function Placed({
  slot,
  c,
  frame,
  className = "",
  animate = true,
  dodge = true,
  expressive = false,
}: {
  slot: Slot;
  c: Character;
  frame: Pick<Frame, "w" | "scaled">;
  className?: string;
  animate?: boolean;
  /** Step aside from buttons and fields it covers (CharacterDodge). */
  dodge?: boolean;
  /** Also render the character's second expression; an `.expr-scope` ancestor swaps it in
   *  while one of its `.expr-trigger` elements is hovered (globals.css). */
  expressive?: boolean;
}) {
  if (!slot.show) return null;
  const anim = animate ? (slot.side === "left" ? "slide-from-left" : "slide-from-right") : "";
  const img = (src: string, h: number, extra: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      draggable={false}
      className={`pixelated max-w-none select-none ${extra}`}
      style={{
        height: unit(h * slot.scale, frame),
        width: "auto",
        transform: slot.mirror ? "scaleX(-1)" : undefined,
      }}
    />
  );
  const alt = expressive ? c.alt : undefined;
  return (
    <div
      aria-hidden
      data-dodge={dodge ? slot.side : undefined}
      className={`pointer-events-none absolute transition-[translate] duration-300 ease-out ${anim} ${className}`}
      style={{ [slot.side]: unit(slot.x, frame), bottom: unit(slot.y, frame) }}
    >
      {img(`/game/portraits/${c.key}.png`, PORTRAIT_H, alt ? "expr-default block" : "block")}
      {alt && img(`/game/portraits/${c.key}-alt.png`, alt.h, `expr-alt ${slot.side === "left" ? "left-0" : "right-0"}`)}
    </div>
  );
}
