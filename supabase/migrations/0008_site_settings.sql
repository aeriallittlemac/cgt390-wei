-- Site-wide settings edited from the admin pages (e.g. the character layout editor).
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.accounts (id) on delete set null
);
