-- Local-only (PGlite) equivalent of the board section of
-- supabase/migrations/0001_init.sql, minus Supabase-specific auth/RLS/storage.
-- Keep column definitions identical to 0001 so 0002 applies cleanly on both.

create table if not exists public.boards (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  name          text not null,
  description   text not null default '',
  sort_order    integer not null default 0,
  bump_limit    integer not null default 300,
  thread_limit  integer not null default 150,
  created_at    timestamptz not null default now()
);

create table if not exists public.threads (
  id              uuid primary key default gen_random_uuid(),
  board_id        uuid not null references public.boards (id) on delete cascade,
  subject         text not null default '',
  created_at      timestamptz not null default now(),
  last_bumped_at  timestamptz not null default now(),
  reply_count     integer not null default 0,
  is_pinned       boolean not null default false,
  is_locked       boolean not null default false,
  is_archived     boolean not null default false
);
create index if not exists threads_board_bump_idx
  on public.threads (board_id, is_pinned desc, last_bumped_at desc);

create table if not exists public.posts (
  id                   bigint generated always as identity primary key,
  thread_id            uuid not null references public.threads (id) on delete cascade,
  board_id             uuid not null references public.boards (id) on delete cascade,
  poster_name          text not null default 'Anonymous',
  tripcode             text,
  body                 text not null,
  attachment_url       text,
  attachment_thumb_url text,
  attachment_meta      jsonb,
  poster_hash          text not null,
  ip_hash              text not null,
  is_op                boolean not null default false,
  deleted_at           timestamptz,
  report_count         integer not null default 0,
  created_at           timestamptz not null default now()
);
create index if not exists posts_thread_idx on public.posts (thread_id, created_at);

create table if not exists public.bans (
  id           uuid primary key default gen_random_uuid(),
  poster_hash  text,
  ip_hash      text,
  reason       text not null default '',
  expires_at   timestamptz,
  created_by   uuid,
  created_at   timestamptz not null default now()
);
create index if not exists bans_lookup_idx on public.bans (poster_hash, ip_hash);

create table if not exists public.reports (
  id             uuid primary key default gen_random_uuid(),
  post_id        bigint not null references public.posts (id) on delete cascade,
  reason         text not null default '',
  reporter_hash  text not null,
  resolved_at    timestamptz,
  created_at     timestamptz not null default now()
);
