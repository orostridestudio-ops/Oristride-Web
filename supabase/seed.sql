-- Dữ liệu mẫu: 2 game mẫu (khớp với sample-games) và 3 tin tức.
-- Chạy lại nhiều lần không bị trùng.

insert into public.games (id, title, tagline, description, developer, accent, tags, featured, sort_order)
values
  ('sky-raiders', 'Sky Raiders', 'Bắn máy bay arcade tốc độ cao',
   'Điều khiển phi đội qua những bầu trời rực lửa, nâng cấp vũ khí và đánh bại những con trùm khổng lồ. Game mẫu dùng để thử toàn bộ luồng tải → cập nhật → chơi.',
   'Orostride Studio', '#f97316', array['Hành động', 'Arcade'], true, 10),
  ('mystic-farm', 'Mystic Farm', 'Nông trại phép thuật thư giãn',
   'Trồng cây thần kỳ, nuôi sinh vật huyền bí và xây dựng ngôi làng của riêng bạn. Game mẫu thứ hai để thử cập nhật nhiều phiên bản.',
   'Orostride Studio', '#22c55e', array['Mô phỏng', 'Thư giãn'], false, 20)
on conflict (id) do update set
  title = excluded.title, tagline = excluded.tagline, description = excluded.description,
  developer = excluded.developer, accent = excluded.accent, tags = excluded.tags,
  featured = excluded.featured, sort_order = excluded.sort_order;

insert into public.news (id, game_id, title, summary, published_at)
values
  ('00000000-0000-4000-8000-000000000001', 'sky-raiders', 'Sky Raiders 1.0 chính thức ra mắt',
   'Phiên bản đầy đủ với 12 màn chơi, 5 trùm và chế độ vô tận.', '2026-11-01T09:00:00+07'),
  ('00000000-0000-4000-8000-000000000002', 'mystic-farm', 'Mystic Farm: mùa thu hoạch sắp đến',
   'Bản cập nhật tới sẽ thêm 8 loại cây mới, sửa lỗi lưu game và tối ưu hiệu năng.', '2026-10-25T09:00:00+07'),
  ('00000000-0000-4000-8000-000000000003', null, 'Chào mừng tới Orostride Launcher',
   'Nơi tải, cập nhật và chơi tất cả game của Orostride Studio.', '2026-10-20T09:00:00+07')
on conflict (id) do update set
  game_id = excluded.game_id, title = excluded.title, summary = excluded.summary,
  published_at = excluded.published_at;
