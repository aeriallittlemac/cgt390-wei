import { PORTRAIT_H, type Character } from "./characters";

/** A character's pixel-art portrait at a whole-number scale (crisp pixels). */
export function Portrait({
  c,
  scale = 2,
  mirror = false,
  className = "",
}: {
  c: Character;
  scale?: number;
  mirror?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/game/portraits/${c.key}.png`}
      alt={c.name}
      width={c.w * scale}
      height={PORTRAIT_H * scale}
      className={`pixelated select-none ${className}`}
      style={mirror ? { transform: "scaleX(-1)" } : undefined}
      draggable={false}
    />
  );
}
