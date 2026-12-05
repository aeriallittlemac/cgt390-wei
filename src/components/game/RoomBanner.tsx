import { Placed } from "./Placed";
import { ROOMS, type Character, type RoomKey } from "./characters";
import { frameOf, type Slot } from "./layout";

/**
 * A page title over the game's room art panning past (like the main menu's backdrop),
 * dimmed, with a character placed per layout spot "banner".
 */
export function RoomBanner({
  room,
  c,
  slot,
  children,
}: {
  room: RoomKey;
  c: Character;
  slot: Slot;
  children: React.ReactNode;
}) {
  const frame = frameOf("banner");
  return (
    <div className="relative overflow-hidden rounded-xl border-[3px] border-black bg-black shadow-[4px_5px_0_rgba(0,0,0,0.35)]">
      <div
        aria-hidden
        className="room-pan absolute inset-0"
        style={{ backgroundImage: `url(${ROOMS[room].src})`, backgroundSize: "auto 100%" }}
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
      <Placed slot={slot} c={c} frame={frame} className="hidden sm:block" dodge={false} expressive />
      <div className="relative flex items-end p-5" style={{ minHeight: frame.h }}>
        <div className="min-w-0 max-w-xl text-white">{children}</div>
      </div>
    </div>
  );
}
