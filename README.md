# I Wanna Be Board

A modernized, anonymous, 4chan-style imageboard for the **I Wanna Be** indie game
community. Next.js (App Router) + Postgres.

See [`PLAN.md`](./PLAN.md) for scope, data model, and milestones.

## Status

- ✅ **M1:** board list, bump-ordered catalog, thread view (greentext, `>>quotes`,
  hover previews, backlinks)
- ✅ **M2:** posting threads/replies with images, tripcodes, verified-dev badge, bump/sage,
  bump + thread limits → archive, cooldowns, inline anchored reply box, polling
- ⬜ M3 archive search · ⬜ M4 animation/art pass · ⬜ M5 usability test

## Local development

Requires **Node 20+**. No accounts or env vars needed: without `DATABASE_URL` the app
uses PGlite (Postgres in WASM) at `.data/pglite` and stores uploads in `.data/uploads`.

```bash
npm install
npm run dev              # http://localhost:3000
```

- Reset local data: stop the server, delete `.data/`.
- Verify a dev tripcode (stop the dev server first; PGlite is single-process):
  post once as `Name#secret`, copy the `!xxxxxxxxxx` shown, then
  `npm run trip:verify -- '!xxxxxxxxxx' 'Lead dev'` (`--list`, `--remove` also work).
- `npm run typecheck` runs TypeScript checks.

## Deployment (Vercel + Supabase)

1. Push `main`; import the repo into Vercel.
2. Set env vars: `DATABASE_URL` (Supabase pooled connection string),
   `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (uploads to the
   `board-attachments` bucket), `POSTER_HASH_SALT`, `TRIPCODE_SALT`.
3. In the Supabase SQL editor run, in order: `supabase/migrations/0001_init.sql`,
   `0002_board_v1.sql`, `0002_board_v1.rls.sql`, `0003_boards_lore_fanart_speedrun.sql`, `0004_fanart_description.sql`.
4. Redeploy.

## Project layout

```
src/app/                    / (boards), /board/[slug] (catalog), /board/[slug]/thread/[no]
src/app/board/actions.ts    createThread / createReply server actions
src/app/p/[no]              permalink → thread#post
src/app/api/post/[no]       JSON for cross-thread hover previews
src/app/media/[file]        local-dev attachment serving
src/components/board/       catalog card, thread view, post card, quote links, forms
src/lib/board/              queries, identity/tripcodes, image pipeline, storage, body parser
src/db/                     Drizzle schema + driver selection (Postgres / PGlite)
supabase/migrations/        canonical SQL
scripts/verify-trip.mjs     mark a tripcode as a verified dev
```

News/Events/auth scaffolding (`/news`, `/events`, `/login`, `/admin`) is parked for post-v1.
