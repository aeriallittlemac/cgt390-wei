-- Supabase-only companion to 0002_board_v1.sql. Run after it in the SQL editor.
-- (Not applied to local PGlite, which has no auth schema.)

alter table public.verified_tripcodes enable row level security;
-- No public policies: only server code (direct DATABASE_URL connection) reads it.
create policy "verified_tripcodes: admin all"
  on public.verified_tripcodes for all using (public.is_admin()) with check (public.is_admin());
