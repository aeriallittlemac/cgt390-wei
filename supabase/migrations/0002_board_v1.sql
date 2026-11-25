-- ============================================================================
--  I Wanna Be Board — v1 board schema additions.
--  Run AFTER 0001_init.sql. Also applied to local PGlite on first boot
--  (see src/db/index.ts), so keep this file portable: no auth.*, storage.*,
--  or RLS-policy statements that reference Supabase-only functions.
-- ============================================================================

-- ------------------------------------------------------------------ boards
alter table public.boards
  add column if not exists allowed_tags text[] not null default '{}',
  add column if not exists theme        jsonb  not null default '{}';

-- ----------------------------------------------------------------- threads
alter table public.threads
  add column if not exists tags        text[]      not null default '{}',
  add column if not exists image_count integer     not null default 0,
  add column if not exists archived_at timestamptz;

alter table public.threads
  add column if not exists search tsvector
  generated always as (to_tsvector('english', coalesce(subject, ''))) stored;

create index if not exists threads_search_idx on public.threads using gin (search);
create index if not exists threads_tags_idx   on public.threads using gin (tags);
create index if not exists threads_archive_idx
  on public.threads (board_id, archived_at desc) where is_archived;

-- ------------------------------------------------------------------- posts
alter table public.posts
  add column if not exists is_dev       boolean not null default false,
  add column if not exists image_sha256 text,
  add column if not exists image_dhash  text;

alter table public.posts
  add column if not exists search tsvector
  generated always as (to_tsvector('english', coalesce(body, ''))) stored;

create index if not exists posts_search_idx on public.posts using gin (search);
create index if not exists posts_sha256_idx on public.posts (image_sha256) where image_sha256 is not null;
create index if not exists posts_poster_idx on public.posts (poster_hash, created_at desc);

-- ------------------------------------------------------- verified_tripcodes
-- A post whose computed tripcode is listed here is marked is_dev (verified badge).
create table if not exists public.verified_tripcodes (
  tripcode    text primary key,
  label       text not null default 'Dev',
  created_at  timestamptz not null default now()
);

-- -------------------------------------------------------------------- seed
insert into public.boards (slug, name, description, sort_order, allowed_tags, theme)
values (
  'iwb',
  'I Wanna Be',
  'General discussion: strats, screenshots, builds, bugs, and everything else.',
  0,
  array['general', 'feedback', 'bug', 'art', 'jam'],
  '{"accent": "#e8b04a", "accentAlt": "#6fc3df", "motif": "pixel"}'::jsonb
)
on conflict (slug) do nothing;
