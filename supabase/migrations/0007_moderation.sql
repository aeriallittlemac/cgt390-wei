-- ============================================================================
--  AI screening, reports, and the admin review queue.
--  Applied automatically by src/db/index.ts. Portable.
--
--  Image flow (src/app/board/actions.ts → src/lib/moderation/):
--    blocklist → AI check → ok:      stored publicly, image_status 'ok'
--                         → unsure:  stored PRIVATELY, image_status 'held'
--                                    (attachment_url holds a private ref,
--                                    never shown publicly until approved)
--                         → reject:  never stored; logged in moderation_events
--  Text is checked right after posting; 'remove' soft-deletes the post
--  (deleted_by NULL = removed by the AI filter) and queues it for review.
-- ============================================================================

alter table public.posts
  add column if not exists image_status   text not null default 'ok',   -- ok | held
  add column if not exists ai_verdict     text,                         -- ok | flag | remove | refused | error | skipped
  add column if not exists ai_category    text,
  add column if not exists ai_reason      text,
  add column if not exists ai_checked_at  timestamptz,
  add column if not exists flagged_at     timestamptz,                  -- in the review queue since
  add column if not exists reviewed_at    timestamptz,
  add column if not exists reviewed_by    uuid references public.accounts (id) on delete set null;

create index if not exists posts_review_queue_idx
  on public.posts (flagged_at desc) where flagged_at is not null and reviewed_at is null;

-- One report per reporter per post.
create unique index if not exists reports_post_reporter_key on public.reports (post_id, reporter_hash);
create index if not exists reports_open_idx on public.reports (post_id) where resolved_at is null;
create index if not exists reports_reporter_idx on public.reports (reporter_hash, created_at desc);

-- Uploads rejected before storage. The image itself is never kept.
create table if not exists public.moderation_events (
  id            bigint generated always as identity primary key,
  kind          text not null,                -- image_rejected | image_refused
  board_id      uuid references public.boards (id) on delete set null,
  poster_hash   text,
  image_sha256  text,
  category      text,
  detail        text not null default '',
  created_at    timestamptz not null default now()
);
create index if not exists moderation_events_created_idx on public.moderation_events (created_at desc);
