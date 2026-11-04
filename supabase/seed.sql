-- Dữ liệu mẫu (tiếng Anh): 2 game mẫu (khớp với sample-games) và 3 tin tức.
-- Chạy lại nhiều lần không bị trùng; chạy lại sẽ GHI ĐÈ tên / mô tả của 2 game mẫu và 3 tin mẫu
-- (không đụng ảnh, giá hay bài viết khác do bạn tạo trong CMS).

insert into public.games (id, title, tagline, description, developer, accent, tags, featured, sort_order)
values
  ('sky-raiders', 'Sky Raiders', 'Fast-paced arcade sky shooter',
   'Lead your squadron through blazing skies, upgrade your weapons and take down colossal bosses. A sample game used to test the full download → update → play flow.',
   'Orostride Studio', '#f97316', array['Action', 'Arcade'], true, 10),
  ('mystic-farm', 'Mystic Farm', 'A cozy magical farming sim',
   'Grow enchanted crops, raise mythical creatures and build a village of your own. A second sample game for testing multi-version updates.',
   'Orostride Studio', '#22c55e', array['Simulation', 'Cozy'], false, 20)
on conflict (id) do update set
  title = excluded.title, tagline = excluded.tagline, description = excluded.description,
  developer = excluded.developer, accent = excluded.accent, tags = excluded.tags,
  featured = excluded.featured, sort_order = excluded.sort_order;

insert into public.news (id, game_id, title, summary, published_at)
values
  ('00000000-0000-4000-8000-000000000001', 'sky-raiders', 'Sky Raiders 1.0 is out now',
   'The full release with 12 stages, 5 bosses and an endless mode.', '2026-11-01T09:00:00+07'),
  ('00000000-0000-4000-8000-000000000002', 'mystic-farm', 'Mystic Farm: harvest season is coming',
   'The next update adds 8 new crops, fixes save issues and improves performance.', '2026-10-25T09:00:00+07'),
  ('00000000-0000-4000-8000-000000000003', null, 'Welcome to Orostride Launcher',
   'The home for downloading, updating and playing every Orostride Studio game.', '2026-10-20T09:00:00+07')
on conflict (id) do update set
  game_id = excluded.game_id, title = excluded.title, summary = excluded.summary,
  published_at = excluded.published_at;
