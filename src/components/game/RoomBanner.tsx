import { Portrait } from "./Portrait";
import { ROOMS, type Character, type RoomKey } from "./characters";

/**
 * A page title over the game's room art panning past (like the main menu's backdrop),
 * dimmed, with a character standing at the right.
 */
export function RoomBanner({
  room,
  c,
  children,
}: {
  room: RoomKey;
  c?: Character;
  children: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border-[3px] border-black bg-black shadow-[4px_5px_0_rgba(0,0,0,0.35)]">
      <div
        aria-hidden
        className="room-pan absolute inset-0"
        style={{ backgroundImage: `url(${ROOMS[room].src})`, backgroundSize: "auto 100%" }}
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
      <div className="relative flex min-h-[12rem] items-end justify-between gap-4 p-5 sm:min-h-[14.25rem]">
        <div className="min-w-0 max-w-xl text-white">{children}</div>
        {c && (
          <Portrait c={c} scale={2} className="portrait-in -mb-5 hidden h-[13.5rem] w-auto shrink-0 sm:block" />
        )}
      </div>
    </div>
  );
}
