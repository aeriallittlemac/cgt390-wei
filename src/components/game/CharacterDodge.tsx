"use client";

import { useEffect } from "react";

// Anything a visitor can click or type into.
const INTERACTIVE =
  'a[href], button, input:not([type="hidden"]), textarea, select, label, summary, [role="button"], [contenteditable="true"]';
const TYPING = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]';
const GAP = 12; // px of clearance once a character has moved
const MAX_SHIFT = 0.85; // never slide more than this share of the character's width

/**
 * Characters step aside: while the pointer is on a button/link/field, or a text field has
 * focus, any character ([data-dodge]) overlapping it slides toward its own side just far
 * enough to clear it, and slides back afterwards. Uses the CSS `translate` property, which
 * stacks with the slide-in animation's `transform`.
 */
export function CharacterDodge() {
  useEffect(() => {
    let hovered: Element | null = null;
    let focused: Element | null = null;
    let frame = 0;

    function update() {
      frame = 0;
      const targets = [hovered, focused]
        .filter((el): el is Element => Boolean(el && el.isConnected))
        .map((el) => el.getBoundingClientRect());
      for (const ch of document.querySelectorAll<HTMLElement>("[data-dodge]")) {
        const current = Number(ch.dataset.shift ?? 0);
        const r = ch.getBoundingClientRect();
        // Where the character stands when it isn't dodging (minus any offset, even mid-slide).
        const now = parseFloat(getComputedStyle(ch).translate) || 0;
        const left = r.left - now, right = r.right - now;
        const side = ch.dataset.dodge === "left" ? "left" : "right";
        let shift = 0;
        for (const t of targets) {
          const overlaps = t.right > left && t.left < right && t.bottom > r.top && t.top < r.bottom;
          if (!overlaps) continue;
          const need = side === "right" ? t.right - left + GAP : -(right - t.left + GAP);
          if (Math.abs(need) > Math.abs(shift)) shift = need;
        }
        const cap = r.width * MAX_SHIFT;
        shift = Math.max(-cap, Math.min(cap, shift));
        if (shift !== current) {
          ch.dataset.shift = String(shift);
          ch.style.translate = shift ? `${shift}px 0` : "";
        }
      }
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };

    const over = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(INTERACTIVE) ?? null;
      if (el !== hovered) { hovered = el; schedule(); }
    };
    const leaveWindow = (e: PointerEvent) => { if (!e.relatedTarget) { hovered = null; schedule(); } };
    const focusIn = (e: FocusEvent) => {
      const el = (e.target as Element | null)?.closest?.(TYPING) ?? null;
      focused = el; schedule();
    };
    const focusOut = () => { focused = null; schedule(); };

    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", leaveWindow);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", focusOut);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", leaveWindow);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", focusOut);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return null;
}
