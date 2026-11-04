-- Trang game kiểu Steam: ảnh chụp màn hình, ngày phát hành, cấu hình yêu cầu.
alter table public.games add column if not exists screenshots text[] not null default '{}';
alter table public.games add column if not exists release_date date;
alter table public.games add column if not exists requirements text not null default '';

comment on column public.games.screenshots is 'Link ảnh chụp màn hình (16:9), theo thứ tự hiển thị trong thư viện ảnh của trang game.';
comment on column public.games.release_date is 'Ngày phát hành; null = chưa công bố. Ngày trong tương lai = "Coming soon".';
comment on column public.games.requirements is 'Cấu hình yêu cầu, mỗi dòng một mục (ví dụ "OS: Windows 10 64-bit").';

-- Dữ liệu mẫu cho 2 game mẫu.
update public.games set release_date = '2026-11-01',
  requirements = E'OS: Windows 10 64-bit\nProcessor: Intel Core i3 or equivalent\nMemory: 4 GB RAM\nGraphics: DirectX 11 compatible GPU\nStorage: 200 MB available space'
  where id = 'sky-raiders' and release_date is null;
update public.games set release_date = '2026-10-25',
  requirements = E'OS: Windows 10 64-bit\nProcessor: Intel Core i5 or equivalent\nMemory: 8 GB RAM\nGraphics: GTX 960 / RX 470\nStorage: 200 MB available space'
  where id = 'mystic-farm' and release_date is null;
