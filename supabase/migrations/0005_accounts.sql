-- ============================================================================
--  Optional accounts + human moderation.
--  Applied automatically by src/db/index.ts (PGlite locally, Postgres when
--  deployed). Portable: no auth.* / Supabase-only statements.
--
--  Posting stays anonymous. posts.account_id privately links a post to the
--  signed-in account that wrote it ("My posts", "(You)"); it is never shown
--  publicly. Admin status comes from the ADMIN_USERNAMES env var, not the DB.
-- ============================================================================

create table if not exists public.accounts (
  id             uuid primary key default gen_random_uuid(),
  username       text not null unique,          -- stored lowercase
  password_hash  text not null,                  -- scrypt$N$r$p$salt$hash
  created_at     timestamptz not null default now()
);

-- Database sessions: the cookie holds a random token; this holds its SHA-256.
create table if not exists public.sessions (
  id          text primary key,
  account_id  uuid not null references public.accounts (id) on delete cascade,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists sessions_account_idx on public.sessions (account_id);

-- Failed sign-ins per (IP, username), for throttling password guessing.
create table if not exists public.login_failures (
  key  text not null,
  at   timestamptz not null default now()
);
create index if not exists login_failures_key_idx on public.login_failures (key, at);

alter table public.posts
  add column if not exists account_id uuid references public.accounts (id) on delete set null,
  add column if not exists deleted_by uuid references public.accounts (id) on delete set null;

create index if not exists posts_account_idx
  on public.posts (account_id, id desc) where account_id is not null;
create index if not exists posts_deleted_idx
  on public.posts (deleted_at desc) where deleted_at is not null;
