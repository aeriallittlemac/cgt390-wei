"use client";

import { useState } from "react";

/**
 * The room art panning behind a page title, with a pause button. The pan runs
 * longer than 5 seconds, so WCAG 2.2.2 asks for a way to stop it. (People with
 * "reduce motion" turned on never see it move; see globals.css.)
 */
export function RoomPan({ src }: { src: string }) {
  const [paused, setPaused] = useState(false);
  return (
    <>
      <div
        aria-hidden
        className={`room-pan absolute inset-0${paused ? " is-paused" : ""}`}
        style={{ backgroundImage: `url(${src})`, backgroundSize: "auto 100%" }}
      />
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        className="font-pixel absolute right-2 top-2 z-10 min-h-6 min-w-6 rounded border border-white/40 bg-black/70 px-2 py-1 text-[10px] uppercase text-white/90 hover:bg-black"
      >
        {paused ? "Play background" : "Pause background"}
      </button>
    </>
  );
}
