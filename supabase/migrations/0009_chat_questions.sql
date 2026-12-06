-- "Ask the archive": one row per question, for rate limiting only.
-- The question text itself isn't kept.
create table if not exists public.chat_questions (
  id bigint generated always as identity primary key,
  poster_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists chat_questions_poster_idx on public.chat_questions (poster_hash, created_at desc);
create index if not exists chat_questions_created_idx on public.chat_questions (created_at desc);