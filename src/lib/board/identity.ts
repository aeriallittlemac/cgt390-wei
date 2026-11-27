import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";

const DEV_POSTER_SALT = "dev-only-poster-salt";
const DEV_TRIP_SALT = "dev-only-tripcode-salt";

function salt(name: "POSTER_HASH_SALT" | "TRIPCODE_SALT", fallback: string): string {
  const v = process.env[name];
  if (v) return v;
  // Deployed without explicit salts: derive one from the database URL, which is
  // already a server-only secret. (Rotating the DB password changes tripcodes;
  // set the env vars to avoid that.)
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (dbUrl) return hmac(dbUrl, `salt|${name}`);
  if (process.env.NODE_ENV === "production") {
    throw new Error(`${name} must be set in production`);
  }
  return fallback;
}

function hmac(key: string, msg: string): string {
  return createHmac("sha256", key).update(msg).digest("base64url");
}

/** Best-effort client IP. On Vercel, x-forwarded-for is set by the edge. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "local";
}

/**
 * poster_hash: stable for one UTC day (cooldowns, day bans).
 * ip_hash:     stable forever (long bans). Raw IPs are never stored.
 */
export async function posterIdentity(): Promise<{ posterHash: string; ipHash: string }> {
  const ip = await clientIp();
  const key = salt("POSTER_HASH_SALT", DEV_POSTER_SALT);
  const day = new Date().toISOString().slice(0, 10);
  return {
    posterHash: hmac(key, `poster|${ip}|${day}`).slice(0, 22),
    ipHash: hmac(key, `ip|${ip}`).slice(0, 22),
  };
}

/** `name#secret` → { name, tripcode: "!xxxxxxxxxx" }. Empty name → "Anonymous". */
export function parseNameField(raw: string): { name: string; tripcode: string | null } {
  const input = raw.trim();
  const hashAt = input.indexOf("#");
  const namePart = (hashAt === -1 ? input : input.slice(0, hashAt)).trim().slice(0, 32);
  const secret = hashAt === -1 ? "" : input.slice(hashAt + 1);
  const name = namePart || "Anonymous";
  if (!secret) return { name, tripcode: null };
  const key = salt("TRIPCODE_SALT", DEV_TRIP_SALT);
  return { name, tripcode: "!" + hmac(key, secret).slice(0, 10) };
}
