import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Server-only. Direct Postgres connection for typed Drizzle queries and
// transactions (e.g. the atomic slot decrement when registering for an event).
// Note: this bypasses RLS — scope access in application code.
const connectionString = process.env.DATABASE_URL;

const client = postgres(connectionString ?? "", { prepare: false });

export const db = drizzle(client, { schema });
