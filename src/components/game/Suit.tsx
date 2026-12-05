// Card suits drawn from shapes, as the game's menu does (its font has no suit glyphs).
export const SUITS = ["diamond", "heart", "club", "spade"] as const;
export type SuitKind = (typeof SUITS)[number];

export function Suit({ kind, className = "" }: { kind: SuitKind; className?: string }) {
  return (
    <svg viewBox="-1 -1 2 2" aria-hidden className={className} fill="currentColor">
      {kind === "diamond" && <polygon points="0,-1 0.7,0 0,1 -0.7,0" />}
      {kind === "heart" && (
        <>
          <circle cx="-0.48" cy="-0.3" r="0.52" />
          <circle cx="0.48" cy="-0.3" r="0.52" />
          <polygon points="-0.98,-0.12 0.98,-0.12 0,1" />
        </>
      )}
      {kind === "spade" && (
        <>
          <circle cx="-0.45" cy="0.12" r="0.48" />
          <circle cx="0.45" cy="0.12" r="0.48" />
          <polygon points="-0.92,-0.02 0.92,-0.02 0,-1" />
          <polygon points="0,0.1 -0.38,1 0.38,1" />
        </>
      )}
      {kind === "club" && (
        <>
          <circle cx="0" cy="-0.45" r="0.42" />
          <circle cx="-0.48" cy="0.12" r="0.42" />
          <circle cx="0.48" cy="0.12" r="0.42" />
          <polygon points="0,0 -0.38,1 0.38,1" />
        </>
      )}
    </svg>
  );
}
