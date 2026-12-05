"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Placed } from "./Placed";
import { randomCharacter, type Character } from "./characters";
import type { Layout } from "./layout";

const SCREEN = { w: 1920, scaled: false };

/**
 * Two characters standing at the screen's sides on wide screens (layout spots cameoLeft /
 * cameoRight), a new pair on each page, never the ones just shown. Picked after mount so
 * server and client markup match. Hidden where a page already has its own character.
 */
export function Cameos({ layout }: { layout: Layout }) {
  const pathname = usePathname();
  const last = useRef<string[]>([]);
  const [pair, setPair] = useState<[Character, Character] | null>(null);

  useEffect(() => {
    const right = randomCharacter(last.current);
    const left = randomCharacter([...last.current, right.key]);
    last.current = [right.key, left.key];
    setPair([left, right]);
  }, [pathname]);

  if (!pair || pathname === "/" || pathname.startsWith("/admin")) return null;
  const [left, right] = pair;
  return (
    <div key={pathname} aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <style>{`.cameos-gate{display:none}@media (min-width:${layout.cameoMinWidth}px){.cameos-gate{display:block}}`}</style>
      <div className="cameos-gate">
        <Placed slot={layout.cameoLeft} c={left} frame={SCREEN} />
        <Placed slot={layout.cameoRight} c={right} frame={SCREEN} />
      </div>
    </div>
  );
}
