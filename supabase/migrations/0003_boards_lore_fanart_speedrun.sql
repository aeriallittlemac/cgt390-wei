-- ============================================================================
--  Replace the single /iwb/ board with three topic boards.
--  Run AFTER 0002. Portable (also applied to local PGlite).
--
--  Deleting /iwb/ cascades to its threads, posts, and reports.
--  Attachment files in storage are NOT removed by this.
-- ============================================================================

delete from public.boards where slug = 'iwb';

insert into public.boards (slug, name, description, sort_order, allowed_tags, theme)
values
  (
    'lore',
    'Lore Discussion',
    'Story, characters, hidden rooms, and theories about what it all means.',
    0,
    array['theory', 'story', 'secrets', 'question', 'general'],
    '{"accent": "#b48cff", "accentLight": "#6b3fc4", "accentAlt": "#e8b04a", "accentAltLight": "#9a6a0c", "motif": "scroll"}'::jsonb
  ),
  (
    'fanart',
    'Fanart',
    'Drawings, pixel art, animations, and works in progress. Image required, so show it.',
    1,
    array['art', 'pixel', 'animation', 'wip', 'request'],
    '{"accent": "#ff7aa8", "accentLight": "#c2335f", "accentAlt": "#7fd6c2", "accentAltLight": "#1f8a75", "motif": "palette"}'::jsonb
  ),
  (
    'speedrun',
    'Speedrunning',
    'Routes, strats, glitches, and PBs. Post your splits.',
    2,
    array['route', 'strat', 'glitch', 'pb', 'question'],
    '{"accent": "#8be05a", "accentLight": "#3d8a1c", "accentAlt": "#5ab8ff", "accentAltLight": "#1f6fae", "motif": "timer"}'::jsonb
  )
on conflict (slug) do nothing;
