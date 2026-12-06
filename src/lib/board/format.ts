/**
 * Client-safe board types + post-body grammar. No server imports here.
 *
 * Grammar:
 *   >>123            quote link to post 123
 *   >line            greentext (a line starting with ">" that isn't a ">>123" quote)
 *   everything else  plain text
 */

export type PublicPost = {
  no: number;
  isOp: boolean;
  name: string;
  tripcode: string | null;
  isDev: boolean;
  devLabel: string | null;
  body: string;
  createdAt: string; // ISO
  image: {
    url: string;
    thumbUrl: string;
    name: string;
    size: number;
    width: number;
    height: number;
  } | null;
  /** The post has an image that's hidden until a moderator reviews it. */
  imageHeld: boolean;
};

export type Segment = { kind: "text"; text: string } | { kind: "quote"; no: number };
export type Line = { green: boolean; segments: Segment[] };

const QUOTE_RE = />>(\d{1,12})/g;

export function parseBody(body: string): Line[] {
  return body.split(/\r?\n/).map((line) => {
    const green = line.startsWith(">") && !/^>>\d/.test(line);
    const segments: Segment[] = [];
    let last = 0;
    for (const m of line.matchAll(QUOTE_RE)) {
      if (m.index > last) segments.push({ kind: "text", text: line.slice(last, m.index) });
      segments.push({ kind: "quote", no: Number(m[1]) });
      last = m.index + m[0].length;
    }
    if (last < line.length) segments.push({ kind: "text", text: line.slice(last) });
    return { green, segments };
  });
}

/** Distinct post numbers a body quotes, in order of first appearance. */
export function quotedNumbers(body: string): number[] {
  const seen = new Set<number>();
  for (const m of body.matchAll(QUOTE_RE)) seen.add(Number(m[1]));
  return [...seen];
}

/** target post no → post nos (in this thread) that quote it. */
export function buildBacklinks(posts: Pick<PublicPost, "no" | "body">[]): Map<number, number[]> {
  const map = new Map<number, number[]>();
  for (const p of posts) {
    for (const target of quotedNumbers(p.body)) {
      if (target === p.no) continue;
      const list = map.get(target) ?? [];
      list.push(p.no);
      map.set(target, list);
    }
  }
  return map;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function relativeTime(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export const LIMITS = {
  body: 2000,
  subject: 100,
  name: 80, // raw name field incl. #secret
} as const;

/** Marks around matched words in search excerpts (ts_headline; rendered as <mark>). */
export const HIT_START = "\u27e6";
export const HIT_END = "\u27e7";
