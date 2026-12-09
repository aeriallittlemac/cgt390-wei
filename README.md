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
- ✅ **AI screening + reports:** anyone can upload. Each image is screened by Claude
  *before* it's stored: clear violations are rejected (and logged), unsure ones are kept
  privately and hidden until an admin approves them. Text is screened right after posting.
  Anyone can report a post; an "illegal content" report, or 3 reports, hides its image.
  Everything flagged lands in the Review queue on `/admin`.
- ✅ **Free image check without a Claude key:** with no `ANTHROPIC_API_KEY`, uploads go
  through NSFW.js, a nudity classifier that runs on the site's own server (no account, no
  bill). Clearly explicit images are rejected; unsure ones are posted and listed in the
  review queue (`NSFW_HOLD_UNSURE=1` hides them until approved). It only detects sexual
  content: not gore, hate symbols, or illegal material. Text gets the word filter only.
- ✅ **Game look:** styled after the game's main menu. Title art header, boards as the
  menu's tilted playing cards, the white swoosh page transition, room art panning behind
  board titles, and character portraits (`public/game/`, copied from the game's sprites)
  in the margins, empty states, and sign-in pages. Joystix font from the game's datafiles.
  Admins place the characters at `/admin/layout` (drag on a preview, like the game's scene
  editor Stage view); saved in the `site_settings` table, live without a redeploy.
- ✅ **M3 archive + search:** threads with no bump for 14 days move to the archive when
  the catalog is opened (`/board/[slug]/archive`, read-only). `/search` does full-text
  search over posts and thread titles (live and archived) with board, tag, and
  live/archive filters, plus search by image (exact file, or resized/re-saved/mirrored
  copies by dHash; the uploaded image isn't stored).
- ✅ **Ask the archive (`/ask`):** questions are answered by a model on Purdue's GenAI
  Studio from the board's own posts (full-text retrieval of the best-matching posts), with
  `>>No.` citations linked to the posts. The model has no tools: it can only read the
  posts it's handed. 5 questions per poster per 10 minutes, `CHAT_DAILY_LIMIT` per day
  site-wide; off without `GENAI_STUDIO_API_KEY`. Questions aren't stored, and questions
  containing personal info are refused before they leave the site.
- ✅ **Word filter (free, always on):** every post's name, subject, and body is checked
  locally before it's saved. Slurs, emails/phone numbers/street addresses, link floods
  (4+ links), and keyboard-mash spam are refused with a message saying what to fix; threats
  and "kys" are posted but sent to the review queue. Blocks are logged without the text.
- ✅ **Moderation log:** every delete, approve, restore, and blocklist change (who, which
  post, when) plus filter rejections, on `/admin` (append-only).
- ✅ **Accessibility pass (WCAG 2.2-informed):** skip link, visible focus ring, persistent
  form labels, 4.5:1 text contrast, pause button on the panning room art, glow stops after
  3 pulses, reduced-motion support, 24px+ nav targets.
- ✅ **SEO:** per-page titles and descriptions, `robots.txt`, `sitemap.xml`, noindex on
  account/admin pages and search results, canonical thread URLs, `DiscussionForumPosting`
  JSON-LD on threads. Security headers (no framing, nosniff, referrer policy).
- ✅ **Governance:** rules at `/rules` and on each board; janitors (`JANITOR_USERNAMES`)
  work the review queue (approve, delete, restore) while the blocklist and layout editor
  stay admin-only.
- ✅ **Mobile:** checked at 390px wide (no sideways scrolling; Trending first on phones).
- ✅ **Analytics events** (GA4, production only): `featured_click`, `board_click`,
  `post_created` (board, thread, tag, kind, has_image), `search`, `image_search`,
  `ask_archive`. Mark `featured_click` and `post_created` as key events in GA4 (Admin →
  Events) so they show up under Key events.
- ⬜ M5 usability test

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
3. Storage tab → Create → **Blob**, connected to the project. This sets
   `BLOB_READ_WRITE_TOKEN` and turns on image uploads (without it, text-only posting).
4. Env vars:
   - `ADMIN_USERNAMES`: comma-separated admin usernames.
   - `JANITOR_USERNAMES`: comma-separated janitor usernames (review queue only).
   - `ANTHROPIC_API_KEY`: turns on AI screening. Set a monthly spend limit in the Claude
     Console. `MODERATION_MODEL` overrides the model (default `claude-opus-5-5`;
     `claude-haiku-5-5` is cheaper).
   - `GENAI_STUDIO_API_KEY`: turns on Ask the archive. Create it at genai.rcac.purdue.edu
     (avatar → Settings → Account → API Keys). `GENAI_STUDIO_MODEL` picks the model
     (default `gpt-oss:120b`); `CHAT_DAILY_LIMIT` caps questions per day (default 500).
   - `POSTER_HASH_SALT` / `TRIPCODE_SALT`: optional, otherwise derived from the DB URL.
   - `CSAM_HASH_MATCHING`: set once uploads are checked against a known-CSAM hash
     database (PhotoDNA, Cloudflare CSAM Scanning Tool). Until then `/admin` shows a warning.
5. Redeploy after changing env vars.

## Project layout

```
src/app/                    / (boards), /board/[slug] (catalog), /board/[slug]/thread/[no]
src/app/board/actions.ts    createThread / createReply server actions
src/app/board/mod-actions.ts  admin delete / restore / approve / block image
src/app/board/report-actions.ts  reportPost
src/lib/moderation/         Claude screening (screen.ts), policy (rules.ts), post state
src/app/admin/held/[file]   admin-only access to images held for review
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
