import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Server-only database handle.
 *
 * - `DATABASE_URL` (or `POSTGRES_URL`) set → hosted Postgres via postgres-js
 *   (Neon from Vercel's Storage tab, Supabase, anything Postgres).
 * - Neither set → PGlite (Postgres in WASM) persisted to `.data/pglite`.
 *   Zero-setup local dev.
 *
 * Either way the board migrations below are applied automatically on first
 * connection, so a fresh database needs no manual SQL. Every file is
 * idempotent (`if not exists` / `on conflict`), so this is also safe on a
 * database where supabase/migrations/0001_init.sql was already run by hand.
 * Connections bypass RLS: scope access in application code.
 */
export type Db = ReturnType<typeof drizzlePg<typeof schema>>;

const MIGRATIONS = [
  "src/db/local/0001_board_base.sql",
  "supabase/migrations/0002_board_v1.sql",
  "supabase/migrations/0003_boards_lore_fanart_speedrun.sql",
  "supabase/migrations/0004_fanart_description.sql",
  "supabase/migrations/0005_accounts.sql",
  "supabase/migrations/0006_banned_images.sql",
  "supabase/migrations/0007_moderation.sql",
  "supabase/migrations/0008_site_settings.sql",
  "supabase/migrations/0009_chat_questions.sql",
];

const TRACKING_TABLE =
  "create table if not exists _local_migrations (name text primary key, applied_at timestamptz not null default now())";

const g = globalThis as unknown as { __iwbDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  // Cache on globalThis so dev-mode HMR doesn't open a new client per reload.
  g.__iwbDb ??= create().catch((err) => {
    g.__iwbDb = undefined;
    throw err;
  });
  return g.__iwbDb;
}

function readMigration(file: string): Promise<string> {
  return fs.readFile(path.join(process.cwd(), file), "utf8");
}

async function create(): Promise<Db> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const client = postgres(url, { prepare: false, onnotice: () => {} });
    await migratePostgres(client);
    return drizzlePg(client, { schema });
  }

  if (process.env.VERCEL) {
    throw new Error(
      "No database configured. In Vercel: Storage → Create Database (Neon), connect it to this project, then redeploy.",
    );
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle: drizzleLite } = await import("drizzle-orm/pglite");
  const dir = path.join(process.cwd(), ".data", "pglite");
  await fs.mkdir(dir, { recursive: true });
  const client = new PGlite(dir);

  await client.exec(TRACKING_TABLE);
  const applied = new Set(
    (await client.query<{ name: string }>("select name from _local_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  for (const file of MIGRATIONS) {
    if (applied.has(file)) continue;
    const sqlText = await readMigration(file);
    await client.transaction(async (tx) => {
      await tx.exec(sqlText);
      await tx.query("insert into _local_migrations (name) values ($1)", [file]);
    });
  }

  // Same query API at runtime; cast so callers see a single type.
  return drizzleLite(client, { schema }) as unknown as Db;
}

/**
 * Apply pending migrations in one transaction. Serverless cold starts can race,
 * so an advisory lock makes concurrent instances wait instead of double-applying.
 */
async function migratePostgres(client: postgres.Sql) {
  await client.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(7347001)`;
    await tx.unsafe(TRACKING_TABLE);
    const rows = await tx<{ name: string }[]>`select name from _local_migrations`;
    const applied = new Set(rows.map((r) => r.name));
    for (const file of MIGRATIONS) {
      if (applied.has(file)) continue;
      await tx.unsafe(await readMigration(file));
      await tx`insert into _local_migrations (name) values (${file})`;
    }
  });
}
