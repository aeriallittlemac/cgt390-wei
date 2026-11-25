import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Server-only database handle.
 *
 * - `DATABASE_URL` set   → Supabase Postgres via postgres-js (production).
 * - `DATABASE_URL` unset → PGlite (Postgres in WASM) persisted to `.data/pglite`,
 *   with the board migrations applied on first boot. Zero-setup local dev.
 *
 * Both are real Postgres, so the same SQL (incl. tsvector search) runs on each.
 * Connections bypass RLS: scope access in application code.
 */
export type Db = ReturnType<typeof drizzlePg<typeof schema>>;

const LOCAL_MIGRATIONS = [
  "src/db/local/0001_board_base.sql",
  "supabase/migrations/0002_board_v1.sql",
  "supabase/migrations/0003_boards_lore_fanart_speedrun.sql",
  "supabase/migrations/0004_fanart_description.sql",
];

const g = globalThis as unknown as { __iwbDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  // Cache on globalThis so dev-mode HMR doesn't open a new PGlite per reload.
  g.__iwbDb ??= create().catch((err) => {
    g.__iwbDb = undefined;
    throw err;
  });
  return g.__iwbDb;
}

async function create(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    return drizzlePg(postgres(url, { prepare: false }), { schema });
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle: drizzleLite } = await import("drizzle-orm/pglite");
  const dir = path.join(process.cwd(), ".data", "pglite");
  await fs.mkdir(dir, { recursive: true });
  const client = new PGlite(dir);

  await client.exec(
    "create table if not exists _local_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const applied = new Set(
    (await client.query<{ name: string }>("select name from _local_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  for (const file of LOCAL_MIGRATIONS) {
    if (applied.has(file)) continue;
    const sqlText = await fs.readFile(path.join(process.cwd(), file), "utf8");
    await client.transaction(async (tx) => {
      await tx.exec(sqlText);
      await tx.query("insert into _local_migrations (name) values ($1)", [file]);
    });
  }

  // Same query API at runtime; cast so callers see a single type.
  return drizzleLite(client, { schema }) as unknown as Db;
}
