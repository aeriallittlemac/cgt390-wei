import "server-only";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, sessions } from "@/db/schema";

// Database sessions: the cookie holds a random token, and the sessions table
// holds its SHA-256 hash. Signing out deletes the row, so a copied cookie stops
// working immediately.

export const SESSION_COOKIE = "iwb_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** isMod: admins and janitors (review queue, approve/delete). Admin-only: blocklist, layout. */
export type Viewer = { id: string; username: string; isAdmin: boolean; isMod: boolean; role: "admin" | "janitor" | "user" };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function listed(envVar: string, username: string): boolean {
  const list = (process.env[envVar] ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(username.toLowerCase());
}

/** Usernames in ADMIN_USERNAMES (comma-separated, case-insensitive) are admins. */
export function isAdminUsername(username: string): boolean {
  return listed("ADMIN_USERNAMES", username);
}

/** Usernames in JANITOR_USERNAMES are janitors: they work the review queue, nothing else. */
export function isJanitorUsername(username: string): boolean {
  return listed("JANITOR_USERNAMES", username);
}

/** Starts a session and sets the cookie. Call only from Server Actions / Route Handlers. */
export async function createSession(accountId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const db = await getDb();
  await db.insert(sessions).values({ id: hashToken(token), accountId, expiresAt });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // not readable from page JavaScript
    secure: process.env.NODE_ENV === "production", // HTTPS only once deployed
    sameSite: "lax", // not sent on cross-site POSTs
    path: "/",
    expires: expiresAt,
  });
}

/** The signed-in account for this request, or null. Cached per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = await getDb();
  const [row] = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      id: accounts.id,
      username: accounts.username,
    })
    .from(sessions)
    .innerJoin(accounts, eq(accounts.id, sessions.accountId))
    .where(eq(sessions.id, hashToken(token)))
    .limit(1);

  if (!row) return null;
  if (row.expiresAt.getTime() <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, row.sessionId));
    return null;
  }
  const isAdmin = isAdminUsername(row.username);
  const isJanitor = !isAdmin && isJanitorUsername(row.username);
  return {
    id: row.id,
    username: row.username,
    isAdmin,
    isMod: isAdmin || isJanitor,
    role: isAdmin ? "admin" : isJanitor ? "janitor" : "user",
  };
});

/** Ends the current session server-side and clears the cookie. */
export async function deleteSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  }
  store.delete(SESSION_COOKIE);
}

/** Only same-site paths, so ?next= can't bounce people to another site. */
export function safeNext(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string") return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}
