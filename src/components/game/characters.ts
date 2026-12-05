// Character portraits copied from the game (sprites/spr_<key>_portrait_default), 136 px tall.
// Jake has no textbox portrait in the game, so he isn't here.
export const CHARACTERS = [
  { key: "bobby", name: "Bobby", w: 90 },
  { key: "ashley", name: "Ashley", w: 80 },
  { key: "brooklyn", name: "Brooklyn", w: 82 },
  { key: "drake", name: "Drake", w: 98 },
  { key: "frenchie", name: "Frenchie", w: 90 },
  { key: "gambino", name: "Gambino", w: 86 },
  { key: "grace", name: "Grace", w: 80 },
  { key: "guy", name: "Guy", w: 98 },
  { key: "job", name: "Job", w: 80 },
  { key: "mcronald", name: "McRonald", w: 80 },
  { key: "mei", name: "Mei", w: 80 },
  { key: "wei", name: "Wei", w: 90 },
] as const;

export type CharacterKey = (typeof CHARACTERS)[number]["key"];
export type Character = (typeof CHARACTERS)[number];

export const PORTRAIT_H = 136;

export function character(key: CharacterKey): Character {
  return CHARACTERS.find((c) => c.key === key)!;
}

/** A random character, optionally avoiding some (e.g. the one shown last). */
export function randomCharacter(avoid: readonly string[] = []): Character {
  const pool = CHARACTERS.filter((c) => !avoid.includes(c.key));
  const list = pool.length ? pool : CHARACTERS;
  return list[Math.floor(Math.random() * list.length)];
}

// Room art from the game, stitched from its Room_Art pieces; all 152 px tall.
export const ROOMS = {
  "1f": { src: "/game/rooms/1f.png", w: 1620 },
  "3f": { src: "/game/rooms/3f.png", w: 1080 },
  classroom: { src: "/game/rooms/classroom.png", w: 270 },
  lab: { src: "/game/rooms/lab.png", w: 270 },
  office: { src: "/game/rooms/office.png", w: 270 },
} as const;
export type RoomKey = keyof typeof ROOMS;
export const ROOM_H = 152;
