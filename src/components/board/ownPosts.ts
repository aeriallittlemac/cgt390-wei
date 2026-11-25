// Per-browser memory of which post numbers you wrote, for "(You)" markers.
// A convenience only: it's fine for this to be empty (private window, cleared storage).
const KEY = "iwb.own";
const NAME_KEY = "iwb.name";
const MAX = 500;

export function readOwnPosts(): Set<number> {
  try {
    const raw = localStorage.getItem(KEY);
    return new Set(raw ? (JSON.parse(raw) as number[]) : []);
  } catch {
    return new Set();
  }
}

export function addOwnPost(no: number): Set<number> {
  const set = readOwnPosts();
  set.add(no);
  try {
    localStorage.setItem(KEY, JSON.stringify([...set].slice(-MAX)));
  } catch {
    /* storage unavailable */
  }
  return set;
}

export function readSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    if (name) localStorage.setItem(NAME_KEY, name);
    else localStorage.removeItem(NAME_KEY);
  } catch {
    /* storage unavailable */
  }
}
