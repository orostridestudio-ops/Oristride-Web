-- Cấp quyền admin CMS cho một tài khoản (tài khoản phải đăng nhập launcher / CMS ít nhất 1 lần trước).
-- Đổi email rồi chạy trong Supabase → SQL Editor.
insert into public.admins (user_id, note)
select id, 'admin CMS'
from auth.users
where email = 'orostride.studio@gmail.com'
on conflict (user_id) do nothing
returning user_id;

-- Xem danh sách admin:
-- select a.user_id, u.email, a.created_at from public.admins a join auth.users u on u.id = a.user_id;

-- Gỡ quyền admin:
-- delete from public.admins where user_id = (select id from auth.users where email = '...');
