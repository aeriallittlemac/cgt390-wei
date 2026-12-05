"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Portrait } from "./Portrait";
import { randomCharacter, type Character } from "./characters";

/**
 * Two characters standing in the page margins on wide screens, a new pair on each page
 * (never the ones just shown), sliding in like the main menu's portrait. Picked after
 * mount so server and client markup match. Hidden where a page already has its own.
 */
export function Cameos() {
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
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-0 hidden min-[1600px]:block">
      <div key={`l-${pathname}`} className="portrait-in-left absolute bottom-0 left-4 opacity-90">
        <Portrait c={left} scale={2} mirror className="block" />
      </div>
      <div key={`r-${pathname}`} className="portrait-in absolute bottom-0 right-4 opacity-90">
        <Portrait c={right} scale={2} className="block" />
      </div>
    </div>
  );
}
