import { Portrait } from "./Portrait";
import { ROOMS, ROOM_H, type Character, type RoomKey } from "./characters";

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

/** A character beside a textbox: for empty states and small notes. */
export function Dialogue({ c, children }: { c: Character; children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-3">
      <Portrait c={c} scale={1} className="portrait-in shrink-0" />
      <TextBox name={c.name} className="mb-4 flex-1">{children}</TextBox>
    </div>
  );
}

/** A little game screen: room art at 2x, a character standing in it, a textbox along the bottom. */
export function GameScene({ room, c, children }: { room: RoomKey; c: Character; children: React.ReactNode }) {
  const r = ROOMS[room];
  return (
    <div
      className="relative overflow-hidden rounded-lg border-[3px] border-black bg-black shadow-[4px_5px_0_rgba(0,0,0,0.35)]"
      style={{ aspectRatio: `${r.w} / ${ROOM_H}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={r.src} alt="" className="pixelated absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-black/20" />
      <div className="absolute bottom-0 left-[6%] h-[92%]">
        <Portrait c={c} scale={2} className="portrait-in h-full w-auto" />
      </div>
      <div className="absolute inset-x-3 bottom-3">
        <TextBox name={c.name}>{children}</TextBox>
      </div>
    </div>
  );
}
