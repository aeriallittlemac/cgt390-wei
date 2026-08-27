# I Wanna Be — Community Platform

Next.js (App Router) + Supabase. News, an anonymous message board, and fan events
for the video game **I Wanna Be**.

See [`PLAN.md`](./PLAN.md) for the full architecture and phased build plan.

## Status

**Phase 0 — Foundation** (current): scaffold, Supabase auth wiring, `/admin` gate,
DB schema + RLS, placeholder pages for all three sections.

## Requirements

- **Node.js 20+ LTS** — install from <https://nodejs.org> if `node -v` fails.

## Local development

```bash
npm install
cp .env.example .env.local          # fill from your Supabase project settings
# apply the schema — either:
#   a) paste supabase/migrations/0001_init.sql into the Supabase SQL Editor, or
#   b) npm run db:push               (needs DATABASE_URL set)
npm run dev                          # http://localhost:3000
```

### Make yourself an admin

Sign in once at `/login`, then in the Supabase SQL Editor:

```sql
update profiles set role = 'admin' where id = '<your-auth-user-id>';
```

## Deployment (course baseline)

1. **Push to GitHub** — commit to `main` of the course repo; confirm the commit on GitHub.
2. **Import into Vercel** — vercel.com → sign in with GitHub → Add New → Project →
   import this repo → keep the detected Next.js settings → Deploy.
3. **Connect Supabase** — in the Vercel project, add Supabase via the Vercel
   Marketplace (or connect the course Supabase project). Confirm these env vars
   reach the deployment:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. **Apply the schema** to the Supabase project (`supabase/migrations/0001_init.sql`).
5. **Set the Supabase Auth redirect URL** to `https://<your-vercel-domain>/auth/callback`
   (Supabase → Authentication → URL Configuration).
6. **Redeploy** so the app picks up the environment variables.

## Project layout

```
content/news/                 MDX articles (Phase 1)
src/app/                      routes: /, /news, /board, /events, /login, /admin
src/app/auth/callback/        magic-link code exchange
src/lib/supabase/             browser / server / middleware / service-role clients
src/db/                       Drizzle schema + connection
supabase/migrations/          canonical SQL (tables, RLS, triggers, storage buckets)
src/middleware.ts             session refresh + /admin guard
```
