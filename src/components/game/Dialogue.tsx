import { Placed } from "./Placed";
import { ROOMS, type Character, type RoomKey } from "./characters";
import { frameOf, type Slot } from "./layout";

/** The game's textbox: a dark box with a white frame and the speaker's name tag. */
export function TextBox({ name, children, className = "" }: { name?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative rounded-md border-[3px] border-white bg-black/85 px-4 pb-3 pt-4 text-sm leading-relaxed text-white shadow-[4px_5px_0_rgba(0,0,0,0.35)] ${className}`}>
      {name && (
        <span className="font-pixel absolute -top-3.5 left-3 rounded-sm border-2 border-white bg-panel-edge px-2 py-0.5 text-[11px] uppercase text-white">
          {name}
        </span>
      )}
      {children}
    </div>
  );
}

/** A character standing behind a textbox, for empty states. Layout spot "dialogue". */
export function Dialogue({ c, slot, children }: { c: Character; slot: Slot; children: React.ReactNode }) {
  const frame = frameOf("dialogue");
  return (
    <div className="@container relative mx-auto w-full overflow-hidden" style={{ maxWidth: frame.w, aspectRatio: `${frame.w} / ${frame.h}` }}>
      <Placed slot={slot} c={c} frame={frame} />
      <div className="absolute inset-x-3 bottom-3">
        <TextBox name={c.name}>{children}</TextBox>
      </div>
    </div>
  );
}

/** A little game screen: room art, a character standing in it, a textbox along the bottom. Spot "scene". */
export function GameScene({ room, c, slot, children }: { room: RoomKey; c: Character; slot: Slot; children: React.ReactNode }) {
  const r = ROOMS[room];
  const frame = frameOf("scene");
  return (
    <div
      className="@container relative overflow-hidden rounded-lg border-[3px] border-black bg-black shadow-[4px_5px_0_rgba(0,0,0,0.35)]"
      style={{ aspectRatio: `${frame.w} / ${frame.h}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={r.src} alt="" className="pixelated absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-black/20" />
      <Placed slot={slot} c={c} frame={frame} />
      <div className="absolute inset-x-3 bottom-3">
        <TextBox name={c.name}>{children}</TextBox>
      </div>
    </div>
  );
}
