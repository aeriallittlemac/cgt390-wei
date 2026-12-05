"use client";

// A small staging editor for the character portraits, after the Stage view of the game's
// scene editor (tools/scene_editor.html): pick a frame, drag characters on it, fine-tune in
// an inspector, see the pointer position. Frames are drawn at their design size and zoomed
// to fit.

import { useEffect, useRef, useState, useTransition } from "react";
import { saveLayout } from "@/app/admin/layout/actions";
import { CHARACTERS, PORTRAIT_H, ROOMS, type CharacterKey } from "@/components/game/characters";
import {
  DEFAULT_LAYOUT,
  FRAMES,
  SLOT_LABELS,
  cleanLayout,
  type Frame,
  type Layout,
  type Slot,
  type SlotKey,
} from "@/components/game/layout";

const charOf = (k: CharacterKey) => CHARACTERS.find((c) => c.key === k)!;
const same = (a: Layout, b: Layout) => JSON.stringify(a) === JSON.stringify(b);

export function LayoutEditor({ initial }: { initial: Layout }) {
  const [layout, setLayout] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [frameKey, setFrameKey] = useState(FRAMES[0].key);
  const frame = FRAMES.find((f) => f.key === frameKey)!;
  const [sel, setSel] = useState<SlotKey>(frame.slots[0]);
  const [who, setWho] = useState<CharacterKey[]>(["brooklyn", "grace"]);
  const [replay, setReplay] = useState(0);
  const [readout, setReadout] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Zoom to fit the stage's box.
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(800);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const z = Math.min(1, boxW / frame.w);

  const dirty = !same(layout, saved);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function pickFrame(k: string) {
    const f = FRAMES.find((x) => x.key === k)!;
    setFrameKey(k);
    setSel(f.slots[0]);
    setReplay((n) => n + 1);
  }
  const setSlot = (k: SlotKey, patch: Partial<Slot>) =>
    setLayout((l) => cleanLayout({ ...l, [k]: { ...l[k], ...patch } }));
  const charFor = (k: SlotKey) => charOf(who[frame.slots.indexOf(k)] ?? who[0]);
  const widthOf = (k: SlotKey) => charFor(k).w * layout[k].scale;

  // ---- dragging (stage px = design px / z) ----
  const drag = useRef<{ k: SlotKey; sx: number; sy: number; ox: number; oy: number } | null>(null);
  function down(e: React.PointerEvent, k: SlotKey) {
    e.preventDefault();
    setSel(k);
    drag.current = { k, sx: e.clientX, sy: e.clientY, ox: layout[k].x, oy: layout[k].y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setReadout(`x ${Math.round((e.clientX - r.left) / z)} from left · y ${Math.round((r.bottom - e.clientY) / z)} from bottom`);
    const d = drag.current;
    if (!d) return;
    const dx = Math.round((e.clientX - d.sx) / z), dy = Math.round((e.clientY - d.sy) / z);
    setSlot(d.k, { x: layout[d.k].side === "left" ? d.ox + dx : d.ox - dx, y: d.oy - dy });
  }
  const up = () => { drag.current = null; };

  function key(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 10 : 1;
    const s = layout[sel];
    const dir = s.side === "left" ? 1 : -1;
    const moves: Record<string, Partial<Slot>> = {
      ArrowLeft: { x: s.x - step * dir }, ArrowRight: { x: s.x + step * dir },
      ArrowUp: { y: s.y + step }, ArrowDown: { y: s.y - step },
    };
    if (moves[e.key]) { e.preventDefault(); setSlot(sel, moves[e.key]); }
  }

  /** Switch the anchor side, keeping the character where it is. */
  function setSide(k: SlotKey, side: Slot["side"]) {
    const s = layout[k];
    if (side === s.side) return;
    setSlot(k, { side, x: frame.w - s.x - widthOf(k) });
  }

  function save() {
    setStatus(null);
    start(async () => {
      const res = await saveLayout(layout);
      if (res.ok) { setSaved(layout); setStatus("Saved. The live site uses it now."); }
      else setStatus(res.error);
    });
  }

  const s = layout[sel];
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select className="field" value={frameKey} onChange={(e) => pickFrame(e.target.value)}>
            {FRAMES.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
          <button type="button" className="btn btn-sm" onClick={() => setReplay((n) => n + 1)}>
            ▶ Replay entrance
          </button>
          <span className="text-xs text-faint">{frame.w}×{frame.h}{frame.scaled ? ", shrinks with the screen" : ""} · zoom {Math.round(z * 100)}%</span>
        </div>

        <div ref={boxRef} className="w-full">
          <div
            tabIndex={0}
            onKeyDown={key}
            onPointerMove={move}
            onPointerUp={up}
            onPointerLeave={() => setReadout("")}
            className="relative overflow-hidden rounded-md border-2 border-line outline-none focus:border-accent"
            style={{ width: frame.w * z, height: frame.h * z }}
          >
            <div className="absolute left-0 top-0 origin-top-left" style={{ width: frame.w, height: frame.h, transform: `scale(${z})` }}>
              <Backdrop frame={frame} />
              {frame.slots.map((k) => {
                const sl = layout[k];
                const c = charFor(k);
                return (
                  <div
                    key={`${k}-${replay}`}
                    onPointerDown={(e) => down(e, k)}
                    className={`absolute cursor-move ${sl.side === "left" ? "slide-from-left" : "slide-from-right"} ${sel === k ? "outline outline-4 outline-accent" : "hover:outline hover:outline-2 hover:outline-white/50"} ${sl.show ? "" : "opacity-30"}`}
                    style={{ [sl.side]: sl.x, bottom: sl.y }}
                    title={SLOT_LABELS[k]}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/game/portraits/${c.key}.png`}
                      alt={c.name}
                      draggable={false}
                      className="pixelated block max-w-none select-none"
                      style={{ height: PORTRAIT_H * sl.scale, width: c.w * sl.scale, transform: sl.mirror ? "scaleX(-1)" : undefined }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <p className="h-4 font-mono text-xs text-faint">{readout}</p>
      </div>

      <aside className="space-y-4 text-sm">
        {frame.slots.length > 1 && (
          <div className="flex gap-1">
            {frame.slots.map((k) => (
              <button key={k} type="button" onClick={() => setSel(k)}
                className={`flex-1 rounded-md border px-2 py-1 text-xs ${sel === k ? "border-accent text-text" : "border-line text-muted"}`}>
                {SLOT_LABELS[k]}
              </button>
            ))}
          </div>
        )}
        <div className="space-y-3 tbox p-3">
          <b>{SLOT_LABELS[sel]}</b>
          <Row label="Show">
            <input type="checkbox" checked={s.show} onChange={(e) => setSlot(sel, { show: e.target.checked })} />
          </Row>
          <Row label="Comes from">
            <select className="field py-1" value={s.side} onChange={(e) => setSide(sel, e.target.value as Slot["side"])}>
              <option value="left">left</option>
              <option value="right">right</option>
            </select>
          </Row>
          <Row label={`x (px from ${s.side})`}><Num value={s.x} onChange={(x) => setSlot(sel, { x })} /></Row>
          <Row label="y (px from bottom)"><Num value={s.y} onChange={(y) => setSlot(sel, { y })} /></Row>
          <Row label="Scale"><Num value={s.scale} min={1} max={8} onChange={(scale) => setSlot(sel, { scale })} /></Row>
          <Row label="Mirror">
            <input type="checkbox" checked={s.mirror} onChange={(e) => setSlot(sel, { mirror: e.target.checked })} />
          </Row>
          <Row label="Preview as">
            <select className="field py-1" value={who[frame.slots.indexOf(sel)] ?? who[0]}
              onChange={(e) => setWho((w) => { const n = [...w]; n[frame.slots.indexOf(sel)] = e.target.value as CharacterKey; return n; })}>
              {CHARACTERS.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
            </select>
          </Row>
          <button type="button" className="text-xs text-muted underline hover:text-text" onClick={() => setSlot(sel, DEFAULT_LAYOUT[sel])}>
            Reset this one to default
          </button>
        </div>

        {frame.key === "screen" && (
          <div className="space-y-2 tbox p-3">
            <Row label="Only on screens ≥ (px)">
              <Num value={layout.cameoMinWidth} onChange={(v) => setLayout((l) => cleanLayout({ ...l, cameoMinWidth: v }))} />
            </Row>
            <p className="text-xs text-faint">
              The dashed box is the page content (1152 px). Below this screen width the margin
              characters are hidden so they don&apos;t cover posts.
            </p>
          </div>
        )}
        {!frame.scaled && frame.key !== "screen" && (
          <p className="text-xs text-faint">
            This frame is as wide as the page content, up to {frame.w} px. On narrower screens
            the character keeps its distance from its side.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" disabled={!dirty || pending} onClick={save}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn btn-sm" disabled={!dirty} onClick={() => setLayout(saved)}>
            Undo changes
          </button>
          {dirty && <span className="text-xs text-accent">Unsaved changes</span>}
        </div>
        {status && <p className="text-xs text-muted">{status}</p>}
      </aside>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-muted">{label}</span>
      {children}
    </label>
  );
}

function Num({ value, onChange, min, max }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <input
      type="number"
      className="field w-24 py-1"
      value={value}
      min={min}
      max={max}
      step={1}
      onChange={(e) => { if (e.target.value !== "" && Number.isFinite(Number(e.target.value))) onChange(Number(e.target.value)); }}
    />
  );
}

/** What each frame looks like behind the characters (art, plus dashed outlines of the page parts). */
function Backdrop({ frame }: { frame: Frame }) {
  const ghost = "pointer-events-none absolute flex items-center justify-center border-2 border-dashed border-white/35 text-sm text-white/50";
  switch (frame.key) {
    case "screen":
      return (
        <div className="absolute inset-0 bg-[#0b1122]">
          <div className="absolute inset-x-0 top-0 h-[59px] border-b-[3px] border-panel-edge bg-panel" />
          <div className={ghost} style={{ left: (frame.w - 1152) / 2, width: 1152, top: 80, bottom: 0 }}>Page content</div>
        </div>
      );
    case "home":
      return (
        <div className="absolute inset-0 bg-[#0b1122]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="absolute h-[96px] w-[500px] rotate-[-3deg] rounded-xl border-[3px] border-black bg-card/80"
              style={{ left: i * 17, top: 70 + i * 112 }} />
          ))}
          <div className={ghost} style={{ left: 557, top: 24, width: 340, height: 360 }}>Trending thread</div>
          <div className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-white/20" style={{ left: 897 }} />
          <span className="absolute bottom-2 text-xs text-white/40" style={{ left: 905 }}>character column (wide screens)</span>
        </div>
      );
    case "banner":
      return (
        <div className="absolute inset-0 bg-black" style={{ backgroundImage: `url(${ROOMS["1f"].src})`, backgroundSize: "auto 100%", imageRendering: "pixelated" }}>
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
          <div className={ghost} style={{ left: 20, bottom: 20, width: 560, height: 120 }}>Board title</div>
        </div>
      );
    case "scene":
      return (
        <div className="absolute inset-0 bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ROOMS.classroom.src} alt="" className="pixelated absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-black/20" />
          <div className={`${ghost} z-10 bg-black/70`} style={{ left: 12, right: 12, bottom: 12, height: 96 }}>Textbox</div>
        </div>
      );
    default:
      return (
        <div className="absolute inset-0 bg-[#0b1122]">
          <div className={`${ghost} z-10 bg-black/70`} style={{ left: 12, right: 12, bottom: 12, height: 64 }}>Textbox</div>
        </div>
      );
  }
}
