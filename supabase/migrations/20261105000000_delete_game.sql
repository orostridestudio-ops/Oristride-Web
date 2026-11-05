-- Xoá hẳn một game (dùng cho game demo / game đăng thử). Gọi từ CMS: Games → game → Delete game permanently.
-- Xoá: tin tức của game, danh sách người sở hữu (entitlements, tự xoá theo khoá ngoại), dòng game.
-- Bản build trên R2 và ảnh trên Storage do CMS xoá trước / sau khi gọi hàm này.
-- KHÔNG lấy lại được. Chỉ admin (bảng admins) gọi được.

create or replace function public.delete_game(p_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.games where id = p_id) then
    raise exception 'Game % not found', p_id using errcode = 'P0002';
  end if;
  delete from public.news where game_id = p_id;
  delete from public.games where id = p_id;  -- entitlements: on delete cascade
end;
$$;

revoke all on function public.delete_game(text) from public, anon;
grant execute on function public.delete_game(text) to authenticated;

-- Storage chỉ xoá được file mà người gọi "đọc" được qua RLS: cho admin đọc bucket media
-- (ảnh vẫn công khai qua link như cũ). Thiếu dòng này thì xoá ảnh không báo lỗi nhưng không xoá gì.
drop policy if exists "Admin đọc media" on storage.objects;
create policy "Admin đọc media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
