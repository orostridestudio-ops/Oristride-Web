# Đăng nhập (Supabase Auth)

Launcher dùng project Supabase `zhqmkmntivuijgrzzdvi` (cấu hình ở
`apps/launcher/src/main/services/config.ts`, có thể ghi đè bằng biến môi trường
`ORO_SUPABASE_URL` / `ORO_SUPABASE_KEY`).

- Toàn bộ đăng nhập chạy ở **main process**. Phiên được mã hoá bằng `safeStorage` (DPAPI) ở
  `%APPDATA%/Orostride Launcher/session.bin` (bản dev: `Orostride Launcher (dev)`); giao diện chỉ nhận tên / email / avatar.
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

## Chỉ đăng nhập bằng Google

Launcher và CMS **chỉ cho đăng nhập bằng Google**: không đăng ký bằng email, không mật khẩu, không
"quên mật khẩu" — nên không cần SMTP hay mẫu email. Bắt buộc khi phát hành cho người chơi thật:

1. **Google Auth Platform → Audience → Publish app** (chuyển từ *Testing* sang *In production*).
   Ở *Testing* chỉ email trong danh sách *Test users* (tối đa 100) đăng nhập được.
2. **Supabase → Authentication → Sign In / Providers → Email**: tắt (để không ai tạo tài khoản
   email bằng cách gọi thẳng API của Supabase).

Ai từng tạo tài khoản bằng email: đăng nhập Google với **cùng địa chỉ Gmail** là vào đúng tài khoản cũ.

## Nếu sau này mở lại đăng nhập bằng email

Phần này đã chuẩn bị sẵn nhưng đang không dùng. Cần thêm lại form email trong launcher
(`pages/Login.tsx`, `main/services/auth.ts`) — xem lịch sử git — rồi:

- Link trong email mở **trang tài khoản trên orostride.com** (`apps/web`):
  `/account/confirmed` (xác nhận email) và `/account/reset` (đặt mật khẩu mới). Trang đọc
  `token_hash` trong link và xác minh với Supabase — không cần launcher, không cần phiên đăng nhập.
- Máy gửi email có sẵn của Supabase chỉ gửi tới thành viên trong organization, và Supabase chỉ cho
  sửa mẫu email khi đã có SMTP riêng — nên làm SMTP trước.

### Cấu hình email
1. **Deploy trang tài khoản:** `npm.cmd run deploy:web` (gắn vào `orostride.com` và `www.orostride.com`).
2. **Supabase → Authentication → URL Configuration:**
   - *Site URL* = `https://orostride.com`
   - *Redirect URLs*: thêm `https://orostride.com/account/**`
3. **Supabase → Authentication → Emails → Templates:** dán nội dung file trong `supabase/email-templates/`:

   | Mẫu | File | Subject |
   |---|---|---|
   | Confirm signup | `confirm-signup.html` | Confirm your Orostride account |
   | Reset password | `reset-password.html` | Reset your Orostride password |

   Link trong mẫu dạng `{{ .SiteURL }}/account/confirmed?token_hash={{ .TokenHash }}&type=email` —
   đừng đổi phần `token_hash`, trang tài khoản cần nó.
0. *(làm trước)* **SMTP riêng**: *Authentication → Emails → SMTP Settings*.
   Ví dụ dùng Resend: thêm tên miền `orostride.com` trong Resend, thêm các bản ghi DNS họ đưa vào
   Cloudflare (DNS của orostride.com), tạo API key rồi điền vào Supabase:
   Host `smtp.resend.com`, Port `465`, Username `resend`, Password = API key,
   Sender `no-reply@orostride.com`, Sender name `Orostride`.

Sửa trang tài khoản trên máy: `npm.cmd run web` (http://localhost:5175).
