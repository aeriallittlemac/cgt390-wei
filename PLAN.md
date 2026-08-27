# I Wanna Be — Community Platform: Build Plan

A community + events platform for the video game **I Wanna Be**, built with Next.js
(App Router) and deployed on Vercel with Supabase as the backend.

---

## 1. Product Scope

Three sections, one site:

| # | Section | What it does | Auth |
|---|---------|--------------|------|
| 1 | **News** | "News article"-style game updates: image banners, videos, dynamic presentation blocks | None at runtime — articles are MDX files in the repo; publishing = a Git push |
| 2 | **Board** | Anonymous 4chan-style message board: boards → threads → posts, no login ever | Fully anonymous |
| 3 | **Events** | Browse / register / save / manage "favors" the game team offers fans | Browsing is public; register / save / manage **require login** |

---

## 2. Tech Stack (locked)

| Concern | Choice |
|---------|--------|
| Framework | Next.js 15, App Router, React Server Components, TypeScript |
| Hosting | Vercel, auto-deploy from the `main` branch of the course GitHub repo |
| Database | Supabase Postgres |
| DB access | `@supabase/supabase-js` for RLS-scoped queries; Drizzle ORM for schema + typed server queries |
| File storage | Supabase Storage (`news-media`, `board-attachments` buckets) |
| Auth | Supabase Auth (email magic-link; GitHub optional). One system serves both fans and admins, split by a `role` column |
| News content | In-repo MDX files under `content/news/`, rendered with custom React presentation components |
| Rate limiting | Upstash Redis via the Vercel Marketplace (free tier); fallback = a Postgres `rate_limit` table |
| CAPTCHA | Cloudflare Turnstile (free, privacy-friendly) — board posting + any future public forms |
| Image processing | `sharp` (re-encode, strip EXIF, thumbnails) in a Route Handler |
| Analytics | Plausible or Umami (no cookie banner) |

### Environment variables

| Var | Where | Purpose |
|-----|-------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | RLS-scoped anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Moderation / admin writes that bypass RLS |
| `DATABASE_URL` | build/dev only | Drizzle migrations |
| `POSTER_HASH_SALT` | server only | HMAC salt for poster/IP hashing on the board |
| `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | server / client | CAPTCHA |

The Vercel + Supabase integration injects the first three into every deployment automatically.

---

## 3. Deployment Sequence (course baseline)

1. **Push to GitHub** — commit the working tree to `main` of the course repo (`aeriallittlemac/cgt390-wei`); confirm the commit is visible on GitHub.
2. **Import into Vercel** — vercel.com → sign in with GitHub → Add New → Project → import the repo → keep the detected Next.js settings → Deploy.
3. **Connect Supabase** — in the Vercel project, add Supabase via the Vercel Marketplace (or connect the course Supabase project). Confirm `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` show up under the deployment's Environment Variables.
4. **Apply the schema** — run `supabase/migrations/0001_init.sql` against the Supabase project (SQL Editor or `supabase db push`).
5. **Redeploy** so the running app picks up the env vars.

---

## 4. Data Model

Canonical DDL lives in `supabase/migrations/0001_init.sql`. `src/db/schema.ts` mirrors it
for typed queries. Summary:

### Auth / profiles
- **profiles** — `id` (= `auth.users.id`), `display_name`, `contact_type` (`email`|`discord`), `contact_value`, `role` (`user`|`admin`), `created_at`. Row auto-created by a trigger on signup.

### Events
- **events** — `id`, `slug`, `title`, `description`, `category` (favor type), `capacity`, `slots_remaining`, `opens_at`, `closes_at`, `happens_at`, `status` (`open`|`full`|`closed`|`completed`), `created_by`.
- **registrations** — `id`, `event_id`, `user_id`, `note`, `contact_type`/`contact_value` (per-registration override; defaults from profile), `status` (`pending`|`confirmed`|`waitlist`|`cancelled`). Unique on `(event_id, user_id)`.
- **saved_events** — `(user_id, event_id)` composite PK, `created_at`.

### Board (anonymous)
- **boards** — `id`, `slug`, `name`, `description`, `sort_order`, `bump_limit`, `thread_limit`.
- **threads** — `id`, `board_id`, `subject`, `created_at`, `last_bumped_at`, `reply_count`, `is_pinned`, `is_locked`, `is_archived`.
- **posts** — `id` (bigint identity), `thread_id`, `board_id`, `poster_name`, `tripcode`, `body`, `attachment_url`, `attachment_thumb_url`, `attachment_meta`, `poster_hash`, `ip_hash`, `is_op`, `deleted_at`, `report_count`.
- **bans** — `id`, `poster_hash`, `ip_hash`, `reason`, `expires_at`, `created_by`.
- **reports** — `id`, `post_id`, `reason`, `reporter_hash`, `resolved_at`.

`poster_hash` = `HMAC(POSTER_HASH_SALT, client_ip + day)` — lets moderators track and ban a
poster for a day without storing raw IPs long-term.

### Row Level Security
- **profiles**: user reads/updates own row; `is_admin()` reads/writes all.
- **events**: anyone reads; only admins write.
- **registrations / saved_events**: user CRUDs rows where `user_id = auth.uid()`; admins full access.
- **boards / threads**: public read. **posts**: public read where `deleted_at is null`. **reports**: public insert.
- All board writes and every moderation action go through server code using the **service-role key**, which bypasses RLS. No anon insert policy is defined on `posts` on purpose — the posting Route Handler enforces bans, rate limits, and CAPTCHA first.

---

## 5. Section One — News

- **Content**: `content/news/<slug>.mdx`, frontmatter (`title`, `excerpt`, `date`, `tags`, `heroImage`, `videoUrl`, `status`).
- **Rendering**: `@next/mdx` or `next-mdx-remote`, with a `components/mdx/` set: `<Banner>`, `<VideoEmbed>`, `<Gallery>`, `<BeforeAfterSlider>`, `<Changelog>`, `<StatCounter>`, `<Spoiler>`, `<Callout>`.
- **Media**: images in `public/news/` for small assets; large banners/video in the `news-media` Supabase bucket, served via `next/image` with blur placeholders. Video lazy-loads with a poster frame.
- **Routes**: `/news` (feed, paginated, tag filter), `/news/[slug]` (article). ISR via `revalidate`.
- **Extras**: RSS feed at `/news/rss.xml`, per-article Open Graph images (`opengraph-image.tsx`), sitemap entries, a featured article surfaced on the landing page.

---

## 6. Section Two — Anonymous Message Board

### Mechanics
- `/board` — list of boards. `/board/[slug]` — thread catalog (grid of OP + thumbnail).
  `/board/[slug]/thread/[id]` — OP + replies.
- No login. Optional `name`; optional **tripcode** (`name#secret` → `name!hash`).
- A post = text + **one optional image** (images only — no video). Greentext, `>>12345`
  post links with hover previews.
- **Bump limit** per board (default 300 replies — thread stops rising). **Thread limit** per
  board — oldest non-pinned thread is archived when a new thread pushes over the cap.
- Auto-archive threads after N days; archived threads are read-only.

### Anti-abuse (built in Phase 3, not deferred)
- Per-IP **rate limiting** (Upstash): e.g. 1 post / 30s, 1 new thread / 5 min, burst cap.
- **Cloudflare Turnstile** on new threads and a poster's first post.
- **Image pipeline**: MIME + size validation → `sharp` re-encode (strips EXIF/GPS) →
  thumbnail → upload processed files only to `board-attachments`. Dimension caps.
- **Wordfilter / regex blocklist**, link throttling, duplicate-post detection, honeypot
  fields + submit-timing checks.
- **Ban system** by `poster_hash` and/or `ip_hash` with expiry + reason; banned users see a ban page.
- **Report** button → moderation queue.
- Legal pages: DMCA, abuse contact, content policy; a documented log-retention + hard-delete policy.
- Real-world launch note: a public anonymous image board legally needs CSAM scanning
  (PhotoDNA / Cloudflare CSAM Scanning) before accepting uploads from strangers. For the
  course prototype, CAPTCHA + a manual moderation queue is the baseline.

### Moderation UI (`/admin/board`)
Report queue, recent-posts stream, one-click delete / ban / lock / pin, poster-hash history,
mass-delete by poster or IP.

### Realtime
Start with client polling every 5–10 s on the thread view. Upgrade to SSE later only if needed.

---

## 7. Section Three — Events / Favors

"Events" = things the dev team offers fans (playtest feedback call, name in credits,
custom level review stream, art commission raffle, …).

### Flows
- **Browse** (`/events`) — public. Filter by category, status, date. Card grid.
- **Detail** (`/events/[slug]`) — public. Description, capacity, slots remaining, open/close
  window, scheduled date. "Register" / "Save" buttons redirect to `/login?next=…` when logged out.
- **Register** — logged-in form with a `note` field; contact defaults from the profile
  (email or Discord tag), overridable per event. Atomic `slots_remaining` decrement in a
  transaction; auto-**waitlist** when full.
- **Save** — one row in `saved_events`. Cross-device automatically (tied to the account).
- **Manage** (`/events/mine`) — the user's registrations + saved events: edit note, cancel
  (frees a slot, promotes the next waitlisted person), see waitlist position.
- **Admin** (`/admin/events`) — CRUD events, confirm/reject registrations, CSV export,
  message registrants (mailto / Discord webhook).

### Capacity & lifecycle
- Registration = a DB transaction: conditional `UPDATE events SET slots_remaining =
  slots_remaining - 1 WHERE id = $1 AND slots_remaining > 0` then insert the registration;
  if no row updated → insert as `waitlist`.
- Cron (Vercel Cron): open events at `opens_at`, close at `closes_at`, mark `completed`
  after `happens_at`, send reminder emails to confirmed registrants whose `contact_type = 'email'`.

---

## 8. Cross-Cutting

- **Admin gate**: `src/middleware.ts` refreshes the Supabase session and redirects
  unauthenticated `/admin/*` requests to `/login`; each admin page re-checks `role = 'admin'`.
- **Shared anti-spam**: Turnstile + Upstash rate-limit middleware, reused by board posting
  and any future public form.
- **Legal / info pages**: Terms, DMCA, content policy, contact.
- **SEO**: metadata API, sitemap, RSS, OG images (news + events).
- **Accessibility**: keyboard nav, alt text on banners, `prefers-reduced-motion` for the
  dynamic news blocks.
- **Backups**: Supabase automated Postgres backups; Storage versioning.

---

## 9. Build Phases

### Phase 0 — Foundation  ← current
Next.js + TS + Tailwind scaffold · Supabase clients (browser / server / middleware) ·
`middleware.ts` session refresh + `/admin` guard · Drizzle config + schema · SQL migration
with all tables, RLS, storage buckets, and the signup trigger · magic-link login +
`/auth/callback` + logout · placeholder pages for all three sections · `.env.example` · README
with the deploy sequence.

### Phase 1 — News
MDX pipeline · `components/mdx/` presentation blocks · `/news` feed + `/news/[slug]` · ISR ·
RSS · OG images · featured article on the landing page.

### Phase 2 — Events
`events` / `registrations` / `saved_events` · browse / detail / register / save / manage ·
capacity transactions + waitlist · profile contact settings · `/admin/events` CRUD ·
Vercel Cron for open/close + email reminders.

### Phase 3 — Board
boards / threads / posts · posting Route Handlers · tripcodes · bump + thread limits ·
image pipeline (`sharp`) · Upstash rate limiting · Turnstile · wordfilter · ban system ·
report queue · `/admin/board` moderation UI · thread-view polling.

### Phase 4 — Polish
Landing page aggregating all three sections · cross-linking · analytics · a11y pass ·
board load testing · Terms / DMCA / contact pages.

---

## 10. Local Development

```bash
# Requires Node 20+ LTS
npm install
cp .env.example .env.local   # fill from Supabase project settings
npm run db:push              # apply Drizzle schema (or run the SQL migration in Supabase)
npm run dev                  # http://localhost:3000
```

To make yourself an admin: sign in once, then in the Supabase SQL Editor run
`update profiles set role = 'admin' where id = '<your-auth-uid>';`
