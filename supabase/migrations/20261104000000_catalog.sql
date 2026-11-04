-- Danh mục game và tin tức hiển thị trong Orostride Launcher.
--
-- Quyền:
--   • Ai cũng đọc được (kể cả chưa đăng nhập) — nhưng chỉ dòng published = true
--     (tin tức: thêm điều kiện published_at <= now(), nên có thể hẹn giờ đăng).
--   • Không ai sửa được qua API. Studio sửa trong Supabase Dashboard (Table Editor),
--     vì dashboard dùng quyền quản trị, không bị RLS chặn.
--
-- Phiên bản mới nhất, dung lượng và file chạy KHÔNG nằm ở đây: launcher đọc từ kho file
-- (games/<id>/latest.json + manifest.json do tool publish-game tạo ra).

-- ---------- games ----------
create table if not exists public.games (
  id          text primary key
              check (id ~ '^[a-z0-9][a-z0-9-]{1,48}$'),           -- khớp --game của publish-game
  title       text not null,
  tagline     text not null default '',
  description text not null default '',
  developer   text not null default 'Orostride Studio',
  accent      text not null default '#ff5a36'
              check (accent ~ '^#[0-9a-fA-F]{6}$'),                -- màu nhấn khi chưa có ảnh
  cover_url   text,                                                -- ảnh dọc 3:4 (thẻ game)
  banner_url  text,                                                -- ảnh ngang 16:9 (banner)
  tags        text[] not null default '{}',
  featured    boolean not null default false,                      -- hiện ở banner Trang chủ
  sort_order  integer not null default 0,                          -- nhỏ đứng trước
  published   boolean not null default true,                       -- false = ẩn khỏi launcher
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.games is 'Game hiển thị trong Orostride Launcher. id phải trùng với --game khi chạy publish-game.';

-- ---------- news ----------
create table if not exists public.news (
  id           uuid primary key default gen_random_uuid(),
  game_id      text references public.games (id) on delete set null,  -- null = tin chung của studio
  title        text not null,
  summary      text not null default '',
  image_url    text,
  url          text,                                                   -- link bài đầy đủ (mở trình duyệt)
  published    boolean not null default true,
  published_at timestamptz not null default now(),                     -- đặt giờ tương lai để hẹn đăng
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists news_published_at_idx on public.news (published_at desc);
create index if not exists news_game_id_idx on public.news (game_id);

comment on table public.news is 'Tin tức trong Orostride Launcher. game_id null = tin chung.';

-- ---------- updated_at tự cập nhật ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists games_set_updated_at on public.games;
create trigger games_set_updated_at before update on public.games
  for each row execute function public.set_updated_at();

drop trigger if exists news_set_updated_at on public.news;
create trigger news_set_updated_at before update on public.news
  for each row execute function public.set_updated_at();

-- ---------- Row Level Security ----------
alter table public.games enable row level security;
alter table public.news  enable row level security;

drop policy if exists "Mọi người đọc game đã phát hành" on public.games;
create policy "Mọi người đọc game đã phát hành"
  on public.games for select
  to anon, authenticated
  using (published);

drop policy if exists "Mọi người đọc tin đã đăng" on public.news;
create policy "Mọi người đọc tin đã đăng"
  on public.news for select
  to anon, authenticated
  using (published and published_at <= now());

-- Project tắt "Automatically expose new tables", nên phải cấp quyền đọc rõ ràng.
-- Chỉ cấp SELECT: không có quyền thêm / sửa / xoá qua API.
grant select on public.games to anon, authenticated;
grant select on public.news  to anon, authenticated;
