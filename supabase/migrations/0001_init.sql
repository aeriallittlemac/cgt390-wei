-- ============================================================================
--  I Wanna Be — community platform
--  Phase 0 schema: profiles + auth, events, anonymous board, moderation.
--  Run ONCE against the Supabase project (SQL Editor or `supabase db push`).
-- ============================================================================

-- ---------------------------------------------------------------- enum types
create type user_role            as enum ('user', 'admin');
create type contact_type         as enum ('email', 'discord');
create type event_status         as enum ('open', 'full', 'closed', 'completed');
create type registration_status  as enum ('pending', 'confirmed', 'waitlist', 'cancelled');

-- ================================================================== profiles
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default '',
  contact_type  contact_type,
  contact_value text,
  role          user_role not null default 'user',
  created_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: self select"
  on public.profiles for select using (auth.uid() = id);

create policy "profiles: self update"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Auto-create a profile row whenever a new auth user is created.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Is the current request an admin? SECURITY DEFINER + table ownership means this
-- does NOT recurse through the profiles RLS policies.
create function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create policy "profiles: admin all"
  on public.profiles for all using (public.is_admin()) with check (public.is_admin());

-- ==================================================================== events
create table public.events (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  title            text not null,
  description      text not null default '',
  category         text not null,
  capacity         integer not null check (capacity >= 0),
  slots_remaining  integer not null check (slots_remaining >= 0),
  opens_at         timestamptz,
  closes_at        timestamptz,
  happens_at       timestamptz,
  status           event_status not null default 'open',
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now()
);

alter table public.events enable row level security;

create policy "events: public select"
  on public.events for select using (true);

create policy "events: admin write"
  on public.events for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================= registrations
create table public.registrations (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  note          text not null default '',
  contact_type  contact_type,
  contact_value text,
  status        registration_status not null default 'pending',
  created_at    timestamptz not null default now(),
  unique (event_id, user_id)
);

alter table public.registrations enable row level security;

create policy "registrations: self select"
  on public.registrations for select using (auth.uid() = user_id);

create policy "registrations: self insert"
  on public.registrations for insert with check (auth.uid() = user_id);

create policy "registrations: self update"
  on public.registrations for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "registrations: self delete"
  on public.registrations for delete using (auth.uid() = user_id);

create policy "registrations: admin all"
  on public.registrations for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================== saved_events
create table public.saved_events (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  event_id    uuid not null references public.events (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, event_id)
);

alter table public.saved_events enable row level security;

create policy "saved_events: self all"
  on public.saved_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ===================================================================== board
create table public.boards (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  name          text not null,
  description   text not null default '',
  sort_order    integer not null default 0,
  bump_limit    integer not null default 300,
  thread_limit  integer not null default 150,
  created_at    timestamptz not null default now()
);

create table public.threads (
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
create index threads_board_bump_idx
  on public.threads (board_id, is_pinned desc, last_bumped_at desc);

create table public.posts (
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
create index posts_thread_idx on public.posts (thread_id, created_at);

create table public.bans (
  id           uuid primary key default gen_random_uuid(),
  poster_hash  text,
  ip_hash      text,
  reason       text not null default '',
  expires_at   timestamptz,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index bans_lookup_idx on public.bans (poster_hash, ip_hash);

create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  post_id        bigint not null references public.posts (id) on delete cascade,
  reason         text not null default '',
  reporter_hash  text not null,
  resolved_at    timestamptz,
  created_at     timestamptz not null default now()
);

alter table public.boards  enable row level security;
alter table public.threads enable row level security;
alter table public.posts   enable row level security;
alter table public.bans    enable row level security;
alter table public.reports enable row level security;

-- Public reads of the board structure and non-deleted posts.
create policy "boards: public select"  on public.boards  for select using (true);
create policy "threads: public select" on public.threads for select using (true);
create policy "posts: public select"   on public.posts   for select using (deleted_at is null);

-- Anyone may file a report.
create policy "reports: public insert" on public.reports for insert with check (true);

-- Admins can read everything on the board for moderation.
create policy "boards: admin all"  on public.boards  for all using (public.is_admin()) with check (public.is_admin());
create policy "threads: admin all" on public.threads for all using (public.is_admin()) with check (public.is_admin());
create policy "posts: admin all"   on public.posts   for all using (public.is_admin()) with check (public.is_admin());
create policy "bans: admin all"    on public.bans    for all using (public.is_admin()) with check (public.is_admin());
create policy "reports: admin all" on public.reports for all using (public.is_admin()) with check (public.is_admin());

-- NOTE: there is deliberately NO anon INSERT/UPDATE policy on boards/threads/posts.
-- The posting Route Handler runs server-side with the service-role key (which
-- bypasses RLS) AFTER it checks bans, rate limits, and the CAPTCHA.

-- ================================================================== storage
insert into storage.buckets (id, name, public)
values ('news-media', 'news-media', true),
       ('board-attachments', 'board-attachments', true)
on conflict (id) do nothing;

create policy "news-media: public read"
  on storage.objects for select using (bucket_id = 'news-media');

create policy "board-attachments: public read"
  on storage.objects for select using (bucket_id = 'board-attachments');

-- Uploads to both buckets happen server-side via the service-role key.
