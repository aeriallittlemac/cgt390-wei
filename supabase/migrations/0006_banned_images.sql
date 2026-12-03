-- ============================================================================
--  Image blocklist: images an admin removed and chose to block from being
--  posted again. Applied automatically by src/db/index.ts. Portable.
--
--  Matching (src/lib/board/blocklist.ts):
--    sha256 → exact same file
--    dhash  → 64-bit perceptual fingerprint; near-copies (resized, re-saved,
--             mirrored) are within a small Hamming distance. NULL for nearly
--             uniform images, whose fingerprints are too generic to compare.
-- ============================================================================

create table if not exists public.banned_images (
  id              bigint generated always as identity primary key,
  sha256          text not null unique,
  dhash           text,
  reason          text not null default '',
  source_post_id  bigint references public.posts (id) on delete set null,
  created_by      uuid references public.accounts (id) on delete set null,
  created_at      timestamptz not null default now(),
  hit_count       integer not null default 0,
  last_hit_at     timestamptz
);
