"use server";

import { createHash } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { accounts, loginFailures } from "@/db/schema";
import { clientIp } from "@/lib/board/identity";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession, safeNext } from "@/lib/auth/session";

export type AuthState = { error?: string; username?: string };

const MAX_FAILURES = 8;
const FAILURE_WINDOW_MIN = 15;

const usernameField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "Usernames are 3–20 letters, numbers, or underscores.");

const signUpSchema = z
  .object({
    username: usernameField,
    password: z.string().min(8, "Passwords need at least 8 characters.").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match.", path: ["confirm"] });

const signInSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Enter your username.").max(40),
  password: z.string().min(1, "Enter your password.").max(200),
});

function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

export async function signUp(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const username = str(fd, "username");
  const parsed = signUpSchema.safeParse({
    username,
    password: str(fd, "password"),
    confirm: str(fd, "confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, username };

  const db = await getDb();
  const passwordHash = await hashPassword(parsed.data.password);
  const [row] = await db
    .insert(accounts)
    .values({ username: parsed.data.username, passwordHash })
    .onConflictDoNothing({ target: accounts.username })
    .returning({ id: accounts.id });
  if (!row) return { error: "That username is taken.", username };

  await createSession(row.id);
  revalidatePath("/", "layout");
  redirect(safeNext(fd.get("next")));
}

export async function signIn(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const username = str(fd, "username");
  const parsed = signInSchema.safeParse({ username, password: str(fd, "password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, username };

  const db = await getDb();
  const key = createHash("sha256")
    .update(`${await clientIp()}|${parsed.data.username}`)
    .digest("hex");
  const since = new Date(Date.now() - FAILURE_WINDOW_MIN * 60_000);

  const [{ n } = { n: 0 }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginFailures)
    .where(and(eq(loginFailures.key, key), gt(loginFailures.at, since)));
  if (n >= MAX_FAILURES) {
    return { error: `Too many attempts. Try again in ${FAILURE_WINDOW_MIN} minutes.`, username };
  }

  const [account] = await db
    .select({ id: accounts.id, passwordHash: accounts.passwordHash })
    .from(accounts)
    .where(eq(accounts.username, parsed.data.username))
    .limit(1);

  const ok = account
    ? await verifyPassword(parsed.data.password, account.passwordHash)
    : (await burnPasswordCheck(parsed.data.password), false);

  if (!account || !ok) {
    await db.insert(loginFailures).values({ key });
    // Keep the table small: drop anything older than a day.
    await db.delete(loginFailures).where(lt(loginFailures.at, new Date(Date.now() - 86_400_000)));
    return { error: "Wrong username or password.", username };
  }

  await db.delete(loginFailures).where(eq(loginFailures.key, key));
  await createSession(account.id);
  revalidatePath("/", "layout");
  redirect(safeNext(fd.get("next")));
}

export async function signOut(): Promise<void> {
  await deleteSession();
  revalidatePath("/", "layout");
  redirect("/");
}
