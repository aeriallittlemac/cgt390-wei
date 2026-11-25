// Mark a tripcode as a verified developer.
//   npm run trip:verify -- '!AbCdEf1234' 'Lead dev'
//   npm run trip:verify -- --list
//   npm run trip:verify -- --remove '!AbCdEf1234'
//
// Uses DATABASE_URL if set (Supabase), else the local PGlite at .data/pglite.
// For PGlite, STOP the dev server first: PGlite allows one process at a time.
import path from "node:path";

const args = process.argv.slice(2);

async function connect() {
  if (process.env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(process.env.DATABASE_URL, { prepare: false });
    return {
      query: (text, params = []) => sql.unsafe(text, params),
      close: () => sql.end(),
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(path.join(process.cwd(), ".data", "pglite"));
  return {
    query: async (text, params = []) => (await db.query(text, params)).rows,
    close: () => db.close(),
  };
}

const db = await connect();
try {
  if (args[0] === "--list" || args.length === 0) {
    const rows = await db.query("select tripcode, label, created_at from verified_tripcodes order by created_at");
    console.table(rows);
  } else if (args[0] === "--remove") {
    await db.query("delete from verified_tripcodes where tripcode = $1", [args[1]]);
    console.log(`Removed ${args[1]}`);
  } else {
    const [trip, label = "Dev"] = args;
    if (!/^![A-Za-z0-9_-]{10}$/.test(trip)) {
      throw new Error(`"${trip}" doesn't look like a tripcode (expected ! + 10 chars).`);
    }
    await db.query(
      "insert into verified_tripcodes (tripcode, label) values ($1, $2) on conflict (tripcode) do update set label = excluded.label",
      [trip, label],
    );
    // Back-mark existing posts so the badge shows on their history too.
    await db.query("update posts set is_dev = true where tripcode = $1", [trip]);
    console.log(`Verified ${trip} as "${label}".`);
  }
} finally {
  await db.close();
}
