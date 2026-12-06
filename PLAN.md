# I Wanna Be Board — Build Plan

A modernized, anonymous, 4chan-style imageboard for the **I Wanna Be** indie game community.
Next.js (App Router) on Vercel, Postgres (Supabase in production, PGlite locally).

The source of truth for *why* is the course proposal. This file is the *how* and the *when*.

---

## 1. Thesis

Indie communities on Discord get real-time energy but no memory: nothing from last week is
findable or linkable. Old forums have memory but no energy. This board aims at the gap:

> **persistent, linkable, visually-driven, anonymous-friendly discussion**

Two bets carry the prototype:

1. **The structure bet (IA):** boards → bump-ordered catalog → threads with `>>quote` reply
   chains, plus an archive you can search, closes the "Discord forgets" gap.
2. **The feel bet (motion + art):** enough animation and art polish that it reads as a 2026
   app, not a 2008 imageboard. This is the differentiator, so it gets disproportionate polish
   on the two core views instead of breadth.

---

## 2. Scope

### In scope for v1 (the prototype)
- Three topic boards: `/lore/` Lore Discussion, `/fanart/` Fanart, `/speedrun/` Speedrunning
  (migration `0003`), each with its own tags and accent palette.
- Catalog view + thread view.
- Posting: new thread + reply, text + one optional image, optional `name#secret` tripcode.
- Inline quoting (`>>postId`), hover previews, backlinks, an inline reply box anchored to the
  post being quoted.
- Bump order, bump limit, thread limit → archive.
- Archive + search across archived threads (text, tag, image hash).
- Basic report button.
- Animation/art pass on catalog + thread views; dark/light theme; per-board palette.

### Out of scope for v1
- **Accounts/auth** beyond optional tripcodes. Dev verification uses a server-side list of
  verified tripcodes, not logins.
- **Moderation tooling** beyond report flags + manual DB access. No ban UI, mod queue UI, or
  wordfilter yet.
- Heavy anti-abuse (Upstash, Turnstile). v1 uses a simple per-poster cooldown in Postgres.
- Multi-board navigation polish, mobile-specific layouts, websockets (polling is fine).
- **News and Events sections** from the earlier three-section plan are parked (§9). Their
  scaffold files stay in the repo but are not linked from the nav and get no work in v1.

---

## 3. Tech Stack

| Concern | Choice |
|---------|--------|
| Framework | Next.js 15, App Router, React 19, TypeScript, Tailwind v4 |
| Hosting | Vercel, auto-deploy from `main` |
| Database | Postgres. **Production:** Supabase via `DATABASE_URL`. **Local:** PGlite (Postgres compiled to WASM, stored in `.data/pglite`), used automatically when `DATABASE_URL` is unset |
| DB access | Drizzle ORM (`src/db/schema.ts`) + raw SQL for full-text search |
| Writes | Server Actions (`src/app/board/actions.ts`), validated with zod |
| Image storage | Supabase Storage bucket `board-attachments` when `SUPABASE_SERVICE_ROLE_KEY` is set; otherwise `.data/uploads`, served by `/media/[file]` |
| Image processing | `sharp`: re-encode (strips EXIF/GPS), 250px thumbnail, sha256 + 64-bit dHash |
| Motion (M4) | `motion` (Framer Motion) for layout/shared-element transitions + staggered reveals; CSS for micro-interactions; all gated on `prefers-reduced-motion` |
| Realtime | Thread view polls (`router.refresh()`) every 15 s |

### Environment variables

| Var | Required? | Purpose |
|-----|-----------|---------|
| `DATABASE_URL` | prod | Supabase Postgres (pooled, `prepare: false`). Unset → local PGlite |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | prod | Upload to Supabase Storage. Unset → local disk |
| `POSTER_HASH_SALT` | prod | HMAC salt for `poster_hash` / `ip_hash` (dev falls back to a fixed string) |
| `TRIPCODE_SALT` | prod | HMAC salt for tripcodes. **Changing it changes everyone's tripcode** |

---

## 4. Data Model

Canonical DDL: `supabase/migrations/0001_init.sql` + `0002_board_v1.sql` +
`0003_boards_lore_fanart_speedrun.sql` (board seed).
Locally, `src/db/local/0001_board_base.sql` (the board subset of 0001, minus Supabase-only
auth/RLS/storage) + `0002` + `0003` are applied to PGlite when the server starts.

### boards
`id`, `slug`, `name`, `description`, `sort_order`, `bump_limit` (300), `thread_limit` (150),
**`allowed_tags text[]`**, **`theme jsonb`** (`accent`, `accentAlt`, plus `accentLight` /
`accentAltLight` for the light theme, and `motif` for the M4 art pass).

### threads
`id`, `board_id`, `subject`, **`tags text[]`**, `created_at`, `last_bumped_at`, `reply_count`,
**`image_count`**, `is_pinned`, `is_locked`, `is_archived`, **`archived_at`**,
**`search tsvector`** (generated from `subject`, GIN-indexed).

### posts
`id` (bigint identity, the public post number), `thread_id`, `board_id`, `poster_name`,
`tripcode`, **`is_dev`**, `body`, `attachment_url`, `attachment_thumb_url`,
`attachment_meta` (`{name, mime, size, width, height}`), **`image_sha256`**, **`image_dhash`**,
`poster_hash`, `ip_hash`, `is_op`, `deleted_at`, `report_count`, `created_at`,
**`search tsvector`** (generated from `body`, GIN-indexed).

### verified_tripcodes
`tripcode` (PK, e.g. `!Ab3dEf9kLq`), `label` (e.g. "Lead dev"). A post whose computed
tripcode appears here gets `is_dev = true` and a verified badge. Seeded by hand in SQL.

### reports / bans
Unchanged from 0001. Reports get UI in M3; bans stay DB-only in v1.

**Why these columns now:** the proposal requires archive + search "from day one".
`archived_at`, the `search` vectors, the image hashes, and `tags` are what M3 queries.
Adding them before any data exists avoids a painful backfill later.

### Identity
- `poster_hash = HMAC(POSTER_HASH_SALT, ip + UTC day)`: stable for one day, used for the
  posting cooldown and (later) bans. Raw IPs are never stored.
- Tripcode: `name#secret` → `name !` + first 10 chars of base64url `HMAC(TRIPCODE_SALT, secret)`.

---

## 5. Information Architecture

| Route | View |
|-------|------|
| `/` | Board list (activity: thread count, post count, last bump) |
| `/board/[slug]` | Catalog grid: thumb, subject, OP excerpt, R/I counts, tag, last bump. New-thread form |
| `/board/[slug]/thread/[no]` | Thread view, addressed by the **OP's post number** (short, linkable URLs) |
| `/p/[no]` | Permalink for any post → redirects to `thread/[op]#p[no]` |
| `/board/[slug]/archive` | Archive list + search (M3) |
| `/search` | Cross-board search (M3) |
| `/media/[file]` | Local-dev attachment serving |

### Post-body grammar
- `>>123` → quote link (same thread: anchor + hover preview; elsewhere: `/p/123`).
- A line starting with `>` (not `>>`) → greentext.
- Everything else is plain text. Rendered as React nodes, never `dangerouslySetInnerHTML`.

### Reply flow
Clicking a post's number opens the reply box **inline, directly under that post**,
pre-filled with `>>no`. Clicking more numbers appends quotes. The box at the bottom of the
thread is the default when nothing is quoted. After posting, the page refreshes, scrolls to
the new post, and highlights it.

---

## 6. Milestones

Status key: ✅ done · 🔨 in progress · ⬜ not started

### M1 — Static views with real layout (no animation) ✅
Validates the IA and data model.
- Data layer: Drizzle schema, migration `0002`, local PGlite bootstrap + seed board.
- `/` board list, `/board/[slug]` catalog, `/board/[slug]/thread/[no]` thread view.
- Body parser: greentext, quote links, backlinks, hover previews.
- Theme tokens (CSS variables) for dark + light and a per-board accent, so M4 builds on them.

**Done when:** seeded data renders in all three views; catalog order follows bump order
(pinned first); backlinks show under quoted posts.

### M2 — Posting + reply/quote end-to-end ✅
- Server Actions: create thread (subject, name#trip, tag, body, optional image; needs at
  least one of subject/body/image),
  reply (name#trip, body, optional image, sage).
- Image pipeline (`sharp`): type/size/dimension checks, re-encode, thumbnail, hashes.
- Tripcodes, verified-dev badge, bump + bump-limit + sage, thread-limit → archive,
  locked/archived threads reject replies.
- Per-poster cooldown (30 s replies, 120 s threads; 5 s / 10 s in dev) using `poster_hash`.
- Inline anchored reply box; scroll + highlight on success; 15 s polling.

**Done when:** a fresh browser can start a thread (with or without an image), reply with a quote, see the
backlink appear, and the thread bumps to the top of the catalog.

### M3 — Archive + search ✅
- Auto-archive: threads with no bump in N days (default 14). Run lazily on catalog load (no cron).
- Thread limit already archives on overflow (M2).
- `/board/[slug]/archive` + `/search`: Postgres full-text (`websearch_to_tsquery`) over
  `posts.search` + `threads.search`, tag filter, and image search (upload an image → exact
  sha256 match, then nearest dHash by Hamming distance).
- Report button → `reports` row + `report_count++`.
- Cut anything not load-bearing for the demo.

**Done when:** a thread that was archived can be found by a phrase from a reply, by its tag,
and by re-uploading its OP image.

### M4 — Animation + art pass (catalog + thread only) ⬜
- Catalog → thread: the card expands into the thread header (shared-element transition).
- Staggered post reveal on thread open; "just posted" entrance for your own post.
- New-reply indicator: soft glow/pulse on posts that arrived since your last poll, not a badge.
- Hover-preview loops in the catalog: animated GIF/WebP thumbs; **WebM support** (client-side
  poster frame capture for the thumbnail) lands here.
- Image-load: blur-up from thumb → full; click-to-expand inline.
- Per-board identity from `boards.theme` (palette, motif art from the game's sprites/tilesets),
  dark/light toggle with custom art assets.
- Subtle sound on post (opt-in, off by default).
- Every effect respects `prefers-reduced-motion`. Motion budget: ≤ 250 ms for
  micro-interactions, ≤ 450 ms for view transitions, ease-out for entrances.

**Done when:** every motion explains a state change (opening, arriving, posting, loading).
None is purely decorative.

### M5 — Usability pass ⬜
- 3–5 real community members post real content for a week.
- Script: (a) post + reply + quote, (b) find a specific old post on their Discord vs. in the
  archive (timed), (c) describe the feel in their own words.

### Stretch (only if M1–M4 are done)
Dev Corner board with auto-pinned devlogs and cross-post summary cards · itch.io/Steam/YouTube
embeds · catalog tag filter chips · moderation queue UI.

---

## 7. Success Criteria (from the proposal)

| Kind | Criterion | Evidence |
|------|-----------|----------|
| Functional | Post → reply → thread archives → found by search | M3 "done when" demo |
| Experiential | Testers call the motion "alive"/"satisfying", not "gimmicky" | M5 interview notes |
| Comparative | Testers find an old post faster here than on Discord | M5 timed task |

---

## 8. Local Development

```bash
# Node 20+
npm install
npm run dev          # http://localhost:3000. No env needed: PGlite + local uploads
```

Reset local data: stop the dev server and delete `.data/`.

To verify a dev tripcode locally, post once with `Name#yoursecret`, copy the `!xxxx` it shows,
then run `npm run trip:verify -- '!xxxx' 'Lead dev'`.

### Deploying (Vercel + Supabase)
1. Push `main`; import into Vercel.
2. Connect Supabase. Set `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, `POSTER_HASH_SALT`, `TRIPCODE_SALT`.
3. Run `0001_init.sql`, `0002_board_v1.sql`, `0002_board_v1.rls.sql`, then
   `0003_boards_lore_fanart_speedrun.sql`, `0004_fanart_description.sql` in the Supabase SQL editor.
4. Redeploy.

---

## 9. Parked (post-v1)

Kept here so the earlier design isn't lost. None of this is built in v1.

- **News:** MDX articles in `content/news/`, presentation components (Banner, VideoEmbed,
  Gallery, BeforeAfterSlider, Changelog), RSS, OG images.
- **Events/favors:** browse/register/save/manage with Supabase Auth, atomic slot decrement +
  waitlist, admin CRUD, Vercel Cron reminders. Tables already exist in `0001_init.sql`.
- **Full anti-abuse:** Upstash rate limiting, Cloudflare Turnstile, wordfilter, duplicate-post
  detection, honeypots, ban UI, `/admin/board` moderation queue, CSAM scanning before any
  public launch, DMCA/content-policy pages.
