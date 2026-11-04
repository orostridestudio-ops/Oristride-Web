# Orostride CMS — soạn tin tức & quản lý game

Trang web nội bộ (`apps/admin`) để studio viết bài và sửa thông tin game, không cần đụng vào
Supabase dashboard. Dữ liệu nằm ở chính project Supabase của launcher; ảnh lưu ở Supabase Storage
(bucket `media`, công khai để launcher hiển thị).

```bash
npm.cmd run admin        # mở ở http://localhost:5174
```

## Cài đặt lần đầu (làm một lần)

1. **Supabase → SQL Editor**: chạy `supabase/migrations/20261104010000_cms.sql`
   (bảng `admins`, cột `body_html`, quyền ghi cho admin, bucket ảnh `media`).
2. **Supabase → Authentication → URL Configuration → Redirect URLs**: thêm
   `http://localhost:5174/**` (khi đưa CMS lên mạng, thêm cả domain của nó, ví dụ `https://cms.orostride.com/**`).
3. Mở CMS, **đăng nhập một lần** (Google hoặc email). Màn hình sẽ báo "Chưa có quyền admin".
4. **SQL Editor**: chạy `supabase/add-admin.sql` (đổi email nếu cần) → tải lại trang CMS.

Thêm biên tập viên khác: họ đăng nhập CMS một lần, rồi chạy lại `add-admin.sql` với email của họ.

## Viết bài

- **Tin tức → Viết bài mới**: tiêu đề, tóm tắt, ảnh bìa, chọn game (hoặc tin chung), nội dung.
- Trình soạn thảo: tiêu đề lớn/nhỏ, đậm, nghiêng, gạch chân, danh sách, trích dẫn, link, ảnh.
  Ảnh có thể **kéo thả** hoặc **dán (Ctrl+V)** thẳng vào bài.
- **Xem trước như trong launcher** trước khi đăng.
- **Lưu nháp** (người chơi chưa thấy) · **Đăng bài** · đặt *Ngày đăng* ở tương lai → **hẹn giờ**.
- Launcher hiện bài mới khi người chơi quay lại cửa sổ, hoặc tối đa sau 5 phút.

## Bảo mật

- Chỉ tài khoản có trong bảng `admins` mới thêm/sửa/xoá được — database (RLS) kiểm tra mỗi lần
  ghi, nên dù ai đó có code CMS cũng không sửa được dữ liệu.
- Launcher lọc HTML bài viết (chỉ giữ chữ, link, ảnh http/https) — script hay mã độc chèn vào bài
  không chạy được.
- Admin đăng nhập launcher sẽ thấy cả game đang ẩn (tiện kiểm tra trước khi ra mắt).

## Đưa CMS lên mạng (sau)

`npm.cmd run build -w @launcher/admin` tạo trang tĩnh ở `apps/admin/dist`. Đăng lên Cloudflare Pages
(miễn phí) hoặc bất kỳ host tĩnh nào, rồi thêm domain đó vào Redirect URLs của Supabase.
