// Where the character portraits stand on the site. Edited at /admin/layout (stored in the
// site_settings table under "layout"); these are the defaults.
//
// Each spot is anchored to one side of its frame and slides in from that side. x = px from
// that side, y = px from the frame's bottom (negative sinks the character below the edge),
// scale = sprite px -> screen px (whole numbers keep pixels crisp). Spots in "scaled" frames
// are designed at the frame's size and shrink with it on smaller screens.

export type Side = "left" | "right";
export type Slot = { side: Side; x: number; y: number; scale: number; mirror: boolean; show: boolean };

export const SLOT_KEYS = ["cameoLeft", "cameoRight", "home", "banner", "scene", "dialogue"] as const;
export type SlotKey = (typeof SLOT_KEYS)[number];

export type Layout = Record<SlotKey, Slot> & {
  /** The page-margin characters only show on screens at least this wide. */
  cameoMinWidth: number;
};

export const DEFAULT_LAYOUT: Layout = {
  cameoLeft: { side: "left", x: 0, y: 0, scale: 3, mirror: true, show: true },
  cameoRight: { side: "right", x: 0, y: 0, scale: 3, mirror: false, show: true },
  cameoMinWidth: 1800,
  home: { side: "right", x: 0, y: 0, scale: 3, mirror: false, show: true },
  banner: { side: "right", x: 24, y: -150, scale: 3, mirror: false, show: true },
  scene: { side: "left", x: 30, y: -120, scale: 3, mirror: false, show: true },
  dialogue: { side: "left", x: 0, y: -40, scale: 3, mirror: false, show: true },
};

/** The frame each spot lives in: its design size, and whether it scales with the screen. */
export type Frame = { key: string; label: string; w: number; h: number; scaled: boolean; slots: SlotKey[] };
export const FRAMES: Frame[] = [
  { key: "screen", label: "Page margins (every page)", w: 1920, h: 1080, scaled: false, slots: ["cameoLeft", "cameoRight"] },
  { key: "home", label: "Home: beside the board cards", w: 1152, h: 440, scaled: false, slots: ["home"] },
  { key: "banner", label: "Board banner", w: 1152, h: 228, scaled: false, slots: ["banner"] },
  { key: "scene", label: "Sign-in / sign-up / not found scene", w: 540, h: 304, scaled: true, slots: ["scene"] },
  { key: "dialogue", label: "Empty board message", w: 720, h: 360, scaled: true, slots: ["dialogue"] },
];
export const frameOf = (k: SlotKey) => FRAMES.find((f) => f.slots.includes(k))!;

export const SLOT_LABELS: Record<SlotKey, string> = {
  cameoLeft: "Left margin character",
  cameoRight: "Right margin character",
  home: "Home character",
  banner: "Banner character",
  scene: "Scene character",
  dialogue: "Empty-board character",
};

const num = (v: unknown, d: number, lo: number, hi: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;

/** Anything (saved JSON, a form) -> a complete, in-range layout. */
export function cleanLayout(raw: unknown): Layout {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_LAYOUT };
  for (const k of SLOT_KEYS) {
    const d = DEFAULT_LAYOUT[k];
    const s = (r[k] && typeof r[k] === "object" ? r[k] : {}) as Record<string, unknown>;
    out[k] = {
      side: s.side === "left" || s.side === "right" ? s.side : d.side,
      x: num(s.x, d.x, -2000, 2000),
      y: num(s.y, d.y, -2000, 2000),
      scale: num(s.scale, d.scale, 1, 8),
      mirror: typeof s.mirror === "boolean" ? s.mirror : d.mirror,
      show: typeof s.show === "boolean" ? s.show : d.show,
    };
  }
  out.cameoMinWidth = num(r.cameoMinWidth, DEFAULT_LAYOUT.cameoMinWidth, 0, 4000);
  return out;
}
