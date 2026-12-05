// Character portraits copied from the game (sprites/spr_<key>_portrait_default), 136 px tall.
// Jake has no textbox portrait in the game, so he isn't here.
// `alt`: a second expression (public/game/portraits/<key>-alt.png, from the game's
// spr_<key>_portrait_<expression>) and its height in sprite px; shown on hover in the banner.
export type Character = {
  key: string;
  name: string;
  w: number;
  alt?: { expression: string; h: number };
};
export const CHARACTERS = [
  { key: "bobby", name: "Bobby", w: 90, alt: { expression: "evil_smile", h: 136 } },
  { key: "ashley", name: "Ashley", w: 80 },
  { key: "brooklyn", name: "Brooklyn", w: 82, alt: { expression: "smiling", h: 136 } },
  { key: "drake", name: "Drake", w: 98, alt: { expression: "angry", h: 140 } },
  { key: "frenchie", name: "Frenchie", w: 90, alt: { expression: "shocked", h: 136 } },
  { key: "gambino", name: "Gambino", w: 86, alt: { expression: "tired", h: 136 } },
  { key: "grace", name: "Grace", w: 80, alt: { expression: "cocky", h: 136 } },
  { key: "guy", name: "Guy", w: 98, alt: { expression: "wink", h: 136 } },
  { key: "job", name: "Job", w: 80, alt: { expression: "annoyed", h: 136 } },
  { key: "mcronald", name: "McRonald", w: 80, alt: { expression: "flex", h: 136 } },
  { key: "mei", name: "Mei", w: 80, alt: { expression: "playful", h: 136 } },
  { key: "wei", name: "Wei", w: 90, alt: { expression: "pumped_up", h: 136 } },
] as const satisfies readonly Character[];

export type CharacterKey = (typeof CHARACTERS)[number]["key"];

export const PORTRAIT_H = 136;

export function character(key: CharacterKey): Character {
  return CHARACTERS.find((c) => c.key === key)!;
}

/** A random character, optionally avoiding some (e.g. the one shown last). */
export function randomCharacter(avoid: readonly string[] = [], opts: { withAlt?: boolean } = {}): Character {
  const pool = (CHARACTERS as readonly Character[]).filter(
    (c) => !avoid.includes(c.key) && (!opts.withAlt || c.alt),
  );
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
