# Đăng nhập (Supabase Auth)

Launcher dùng project Supabase `zhqmkmntivuijgrzzdvi` (cấu hình ở
`apps/launcher/src/main/services/config.ts`, có thể ghi đè bằng biến môi trường
`ORO_SUPABASE_URL` / `ORO_SUPABASE_KEY`).

- Toàn bộ đăng nhập chạy ở **main process**. Phiên được mã hoá bằng `safeStorage` (DPAPI) ở
  `%APPDATA%/@launcher/app/session.bin`; giao diện chỉ nhận tên / email / avatar.
- Bấm **Chơi** → launcher truyền access token Supabase của người chơi cho game qua
  `--oro-token=<jwt>` (tự làm mới nếu sắp hết hạn). Trong Unity, gọi Supabase
  `GET /auth/v1/user` với header `Authorization: Bearer <jwt>` để biết người chơi là ai.

## Bật đăng nhập Google

1. **Google Cloud Console** → chọn/tạo project → *APIs & Services*:
   - *OAuth consent screen*: User type **External**, tên app **Orostride**, email hỗ trợ, scopes
     chỉ cần `email`, `profile`, `openid`. Khi sẵn sàng cho người chơi thật: **Publish app**
     (lúc ở chế độ *Testing* chỉ tài khoản trong danh sách Test users đăng nhập được).
   - *Credentials → Create credentials → OAuth client ID*: loại **Web application**.
     *Authorized redirect URIs*: `https://zhqmkmntivuijgrzzdvi.supabase.co/auth/v1/callback`
2. **Supabase → Authentication → Sign In / Providers → Google**: bật, dán *Client ID* và
   *Client Secret*, Save.
3. **Supabase → Authentication → URL Configuration → Redirect URLs**: thêm đủ 3 dòng
   (launcher nhận kết quả ở một trong các cổng này):
   ```
   http://127.0.0.1:47615/auth/callback
   http://127.0.0.1:47616/auth/callback
   http://127.0.0.1:47617/auth/callback
   ```
   Thiếu bước này, Supabase sẽ chuyển trình duyệt về *Site URL* thay vì về launcher, và
   launcher đứng chờ tới khi người chơi bấm Huỷ.

## Đăng ký bằng email

- Mặc định Supabase bật **Confirm email**: người chơi phải bấm link trong email trước khi đăng nhập được.
- **Quan trọng:** máy gửi email có sẵn của Supabase chỉ gửi tới email của thành viên trong
  organization, và giới hạn vài email mỗi giờ. Để người chơi thật đăng ký được, cấu hình SMTP riêng
  ở *Authentication → Emails → SMTP Settings* (ví dụ Resend, Amazon SES, Brevo).
- *Site URL* (trang mà link xác nhận / đặt lại mật khẩu mở ra) đang là `http://localhost:3000`.
  Đổi thành website của studio khi có; trang đó chỉ cần báo "Đã xác nhận, hãy quay lại launcher".
- Khi đang phát triển, có thể tắt *Confirm email* ở *Authentication → Sign In / Providers → Email*
  để đăng ký xong vào luôn — nhớ bật lại trước khi phát hành.
