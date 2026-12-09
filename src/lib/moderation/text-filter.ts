/**
 * Free, local text filter. Runs on every post before it is saved, with or
 * without an AI key, so the basics are covered even when Claude screening is off.
 *
 *   block → the post is refused with a message that says what to change
 *   flag  → the post goes up, and lands in the moderators' review queue
 *
 * It is deliberately small. Word lists are easy to dodge and easy to misfire,
 * so it only blocks things that are almost never fine on this board (slurs,
 * someone's phone number or email, link floods) and only flags the rest.
 * Moderators and reports remain the real backstop.
 */

export type FilterResult =
  | { action: "ok" }
  | { action: "block" | "flag"; category: string; reason: string; message: string };

/** Lowercase, undo common letter swaps, and drop separators ("n.i.g", "f a g"). */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/3/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/0/g, "o")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-z]+/g, "")
    .replace(/(.)\1{2,}/g, "$1$1");
}

// Slurs long enough to match anywhere in the squashed text (catches "n i g g e r").
const SLURS = /n+i+gg+(?:a|er|uh|ah)|faggot|tranny|trannies|wetback|raghead|towelhead/;

// Short slurs that are also parts of normal words ("spice", "raccoon"),
// so they only count as whole words.
const SHORT_SLURS = new Set(["fag", "fags", "spic", "spics", "coon", "coons", "kike", "kikes"]);

const HARASS: RegExp[] = [
  /\bkys\b/i,
  /\bkill\s+(?:your|ur)\s*self\b/i,
  /\b(?:i'?ll|i\s+will|gonna|going\s+to)\s+(?:kill|shoot|stab|find)\s+(?:you|u)\b/i,
];

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,}/i;
// Phone numbers written with separators: (765) 555-0123, 765.555.0123, +1 765 555 0123.
// A bare run of digits (a speedrun time, a score) doesn't count.
const PHONE = /(?:\+?\d{1,2}[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/;
const SSN = /\b\d{3}-\d{2}-\d{4}\b/;
const STREET =
  /\b\d{2,5}\s+(?:[NSEW]\.?\s+)?[A-Za-z]+(?:\s+[A-Za-z]+)?\s+(?:st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane)\b/i;
const LINK = /\bhttps?:\/\/\S+|\bwww\.[a-z0-9-]+\.[a-z]\S*/gi;

const MAX_LINKS = 3;

function block(category: string, reason: string, message: string): FilterResult {
  return { action: "block", category, reason, message };
}
function flag(category: string, reason: string): FilterResult {
  return { action: "flag", category, reason, message: "" };
}

export function checkText(...parts: string[]): FilterResult {
  const raw = parts.filter(Boolean).join("\n");
  if (!raw.trim()) return { action: "ok" };

  const words = raw.split(/\s+/).map(normalize).filter(Boolean);
  if (SLURS.test(normalize(raw)) || words.some((w) => SHORT_SLURS.has(w))) {
    return block("hate", "Slur matched by the word filter.", "Slurs aren't allowed here. Edit your post and try again.");
  }

  if (EMAIL.test(raw) || PHONE.test(raw) || SSN.test(raw) || STREET.test(raw)) {
    return block(
      "personal_info",
      "Looks like an email, phone number, or street address.",
      "Don't post emails, phone numbers, or addresses, including your own. Remove it and try again.",
    );
  }

  const links = raw.match(LINK)?.length ?? 0;
  if (links > MAX_LINKS) {
    return block("spam", `${links} links in one post.`, `Posts can have at most ${MAX_LINKS} links.`);
  }

  // Keyboard mashing / copy-paste floods: one character or word repeated over and over.
  const compact = raw.replace(/\s+/g, "");
  if (compact.length >= 40 && new Set(compact).size <= 3) {
    return block("spam", "Repeated characters.", "That post looks like spam. Write something people can read.");
  }
  const lower = raw.toLowerCase().split(/\s+/).filter(Boolean);
  if (lower.length >= 20 && new Set(lower).size / lower.length < 0.15) {
    return block("spam", "The same words repeated.", "That post looks like spam. Write something people can read.");
  }

  if (HARASS.some((re) => re.test(raw))) {
    return flag("harassment", "Possible threat or \"kill yourself\" (word filter).");
  }
  if (links > 0 && raw.replace(LINK, "").replace(/\W/g, "").length < 4) {
    return flag("spam", "A bare link with almost no text (word filter).");
  }
  return { action: "ok" };
}
