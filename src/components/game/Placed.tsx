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
}: {
  slot: Slot;
  c: Character;
  frame: Pick<Frame, "w" | "scaled">;
  className?: string;
  animate?: boolean;
}) {
  if (!slot.show) return null;
  const anim = animate ? (slot.side === "left" ? "slide-from-left" : "slide-from-right") : "";
  return (
    <div
      aria-hidden
      data-dodge={slot.side}
      className={`pointer-events-none absolute transition-[translate] duration-300 ease-out ${anim} ${className}`}
      style={{ [slot.side]: unit(slot.x, frame), bottom: unit(slot.y, frame) }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/game/portraits/${c.key}.png`}
        alt=""
        width={c.w}
        height={PORTRAIT_H}
        draggable={false}
        className="pixelated block max-w-none select-none"
        style={{
          height: unit(PORTRAIT_H * slot.scale, frame),
          width: "auto",
          transform: slot.mirror ? "scaleX(-1)" : undefined,
        }}
      />
    </div>
  );
}
