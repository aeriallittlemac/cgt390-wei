// Decision rule for the on-server nudity detector (nsfw.ts). Pure, so it can be tested
// without real explicit images.
//
// NSFW.js classes: Neutral, Drawing, Sexy, Porn, Hentai (probabilities summing to 1).
//   - clearly explicit (Porn or Hentai >= REMOVE_AT)       -> "remove": rejected at upload
//   - unsure (Porn + Hentai >= FLAG_AT, or Sexy >= FLAG_AT) -> "flag": queued for review
//   - otherwise                                            -> "ok"
export const REMOVE_AT = 0.85;
export const FLAG_AT = 0.5;

export type NsfwVerdict = { verdict: "ok" | "flag" | "remove"; category: string | null; reason: string };

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function nsfwVerdict(p: Record<string, number>): NsfwVerdict {
  const porn = p.Porn ?? 0;
  const hentai = p.Hentai ?? 0;
  const sexy = p.Sexy ?? 0;
  const scores = `porn ${pct(porn)}, hentai ${pct(hentai)}, suggestive ${pct(sexy)}`;
  if (porn >= REMOVE_AT || hentai >= REMOVE_AT) {
    return { verdict: "remove", category: "sexual", reason: `Nudity detector: explicit (${scores}).` };
  }
  if (porn + hentai >= FLAG_AT || sexy >= FLAG_AT) {
    return { verdict: "flag", category: "sexual", reason: `Nudity detector: possibly suggestive (${scores}).` };
  }
  return { verdict: "ok", category: null, reason: "" };
}