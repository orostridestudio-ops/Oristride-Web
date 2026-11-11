-- Icon vuông của game: biểu tượng nhỏ ở cột trái launcher, danh sách game đã cài…
-- Không có icon thì launcher cắt phần trên của ảnh cover.
alter table public.games add column if not exists icon_url text;

comment on column public.games.icon_url is 'Icon vuông (1:1, 512×512), hiện ở kích thước nhỏ: cột trái launcher, danh sách game đã cài. Null = dùng phần trên của cover.';
