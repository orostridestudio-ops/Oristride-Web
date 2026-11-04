-- CMS cho studio: admin được thêm / sửa game và tin tức, upload ảnh.
-- Người chơi vẫn chỉ đọc được nội dung đã phát hành (policy ở migration trước).

-- ---------- Danh sách admin ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  note       text not null default '',
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- Không có policy nào → không ai đọc/sửa bảng này qua API. Thêm admin bằng SQL Editor.

-- true nếu người đang gọi là admin. security definer để đọc được bảng admins.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Nội dung bài viết ----------
alter table public.news add column if not exists body_html text not null default '';
comment on column public.news.body_html is 'Nội dung bài (HTML từ trình soạn thảo). Launcher lọc lại trước khi hiển thị.';

-- ---------- Quyền admin trên games / news ----------
drop policy if exists "Admin đọc mọi game" on public.games;
create policy "Admin đọc mọi game" on public.games for select to authenticated
  using ((select public.is_admin()));
drop policy if exists "Admin thêm game" on public.games;
create policy "Admin thêm game" on public.games for insert to authenticated
  with check ((select public.is_admin()));
drop policy if exists "Admin sửa game" on public.games;
create policy "Admin sửa game" on public.games for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- Không cho xoá game qua CMS (game có thể đang được cài trên máy người chơi): dùng published = false.

drop policy if exists "Admin đọc mọi tin" on public.news;
create policy "Admin đọc mọi tin" on public.news for select to authenticated
  using ((select public.is_admin()));
drop policy if exists "Admin thêm tin" on public.news;
create policy "Admin thêm tin" on public.news for insert to authenticated
  with check ((select public.is_admin()));
drop policy if exists "Admin sửa tin" on public.news;
create policy "Admin sửa tin" on public.news for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admin xoá tin" on public.news;
create policy "Admin xoá tin" on public.news for delete to authenticated
  using ((select public.is_admin()));

-- Quyền ở mức bảng; RLS ở trên quyết định ai thực sự được làm.
grant insert, update on public.games to authenticated;
grant insert, update, delete on public.news to authenticated;

-- ---------- Ảnh (Supabase Storage) ----------
-- Bucket công khai: ai cũng xem được ảnh qua link, chỉ admin upload / sửa / xoá.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin upload media" on storage.objects;
create policy "Admin upload media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
drop policy if exists "Admin sửa media" on storage.objects;
create policy "Admin sửa media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
drop policy if exists "Admin xoá media" on storage.objects;
create policy "Admin xoá media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
