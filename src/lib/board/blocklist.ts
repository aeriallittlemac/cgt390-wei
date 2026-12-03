import "server-only";
import { eq, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { bannedImages } from "@/db/schema";

/**
 * Image blocklist matching. Two images count as the same if their files are
 * identical (sha256) or their 64-bit dHash fingerprints differ in at most
 * MAX_DISTANCE bits. Resizing, recompressing, and small color changes move a
 * dHash by a few bits; unrelated images are typically 25+ bits apart.
 */
export const MAX_DISTANCE = 8;

/**
 * Nearly uniform images (blank, solid color, simple gradients) produce
 * fingerprints like 0000… or ffff…, which many innocent images share. Those
 * are blocked only by exact file match.
 */
export function usableDhash(hex: string | null | undefined): string | null {
  if (!hex || !/^[0-9a-f]{16}$/.test(hex)) return null;
  let ones = 0;
  for (let v = BigInt("0x" + hex); v > 0n; v >>= 1n) ones += Number(v & 1n);
  return ones <= 6 || ones >= 58 ? null : hex;
}

// Postgres: hex text → bit(64), XOR, count differing bits.
const distance = (hex: string) =>
  sql`bit_count(('x' || ${bannedImages.dhash})::bit(64) # ('x' || ${hex})::bit(64))`;

/**
 * Returns the matching blocklist entry (and records the hit), or null.
 * `dhashes` should include the mirrored fingerprint to catch flipped copies.
 */
export async function findBlockedImage(sha256: string, dhashes: string[]) {
  const db = await getDb();
  const usable = dhashes.map(usableDhash).filter((h): h is string => h !== null);
  const near = usable.map((h) => sql`(${bannedImages.dhash} is not null and ${distance(h)} <= ${MAX_DISTANCE})`);

  const [hit] = await db
    .select({ id: bannedImages.id })
    .from(bannedImages)
    .where(or(eq(bannedImages.sha256, sha256), ...near))
    .limit(1);
  if (!hit) return null;

  await db
    .update(bannedImages)
    .set({ hitCount: sql`${bannedImages.hitCount} + 1`, lastHitAt: new Date() })
    .where(eq(bannedImages.id, hit.id));
  return hit;
}
