# I Wanna Be Board

A modernized, anonymous, 4chan-style imageboard for the **I Wanna Be** indie game
community. Next.js (App Router) + Postgres.

See [`PLAN.md`](./PLAN.md) for scope, data model, and milestones.

## Status

- ✅ **M1:** board list, bump-ordered catalog, thread view (greentext, `>>quotes`,
  hover previews, backlinks)
- ✅ **M2:** posting threads/replies with images, tripcodes, verified-dev badge, bump/sage,
  bump + thread limits → archive, cooldowns, inline anchored reply box, polling
- ✅ **Accounts (optional):** sign up / sign in with username + password, "My posts"
  (`/me`), "(You)" across devices. Posts stay anonymous: usernames are never shown.
- ✅ **Human moderation:** admins (usernames in `ADMIN_USERNAMES`) get Delete buttons on
  posts and an `/admin` page with recent posts and undo for deletions.
- ✅ **Image blocklist:** when deleting a post with an image, admins can block it. Exact,
  resized/re-saved, and mirrored copies are rejected at upload (sha256 + dHash);
  managed under Blocked images on `/admin`.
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
- Become an admin locally: sign up at `/signup`, then add
  `ADMIN_USERNAMES=yourname` to `.env.local` and restart.

## Deployment (Vercel)

1. Import the repo into Vercel.
2. Storage tab → Create Database → Neon, connected to the project. This sets
   `DATABASE_URL`; the app creates its tables on first request (no manual SQL).
3. Optional env vars: `ADMIN_USERNAMES` (comma-separated admin usernames),
   `POSTER_HASH_SALT` / `TRIPCODE_SALT` (otherwise derived from the DB URL),
   `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` to enable image uploads
   (Supabase `board-attachments` bucket; without them, text-only posting).
4. Redeploy after changing env vars.

## Project layout

```
src/app/                    / (boards), /board/[slug] (catalog), /board/[slug]/thread/[no]
src/app/board/actions.ts    createThread / createReply server actions
src/app/board/mod-actions.ts  admin deletePost / restorePost
src/app/account/actions.ts  signUp / signIn / signOut; pages /login /signup /me /admin
src/lib/auth/               password hashing (scrypt), database sessions, admin check
src/app/p/[no]              permalink → thread#post
src/app/api/post/[no]       JSON for cross-thread hover previews
src/app/media/[file]        local-dev attachment serving
src/components/board/       catalog card, thread view, post card, quote links, forms
src/lib/board/              queries, identity/tripcodes, image pipeline, storage, body parser
src/db/                     Drizzle schema + driver selection (Postgres / PGlite)
supabase/migrations/        canonical SQL
scripts/verify-trip.mjs     mark a tripcode as a verified dev
```

News/Events placeholders (`/news`, `/events`) are parked for post-v1.
