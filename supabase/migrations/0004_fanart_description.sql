-- Images are optional on every board, so drop "Image required" from /fanart/.
update public.boards
set description = 'Drawings, pixel art, animations, and works in progress.'
where slug = 'fanart';
