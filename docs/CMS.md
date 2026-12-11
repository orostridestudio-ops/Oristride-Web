# Orostride CMS — tin tức, thông tin game

**https://admin.orostride.com** — trang web nội bộ (`apps/admin`) để studio viết bài và sửa thông tin
game hiện trên orostride.com. Đăng nhập bằng **Cloudflare Access**.

**Dữ liệu nằm ở đâu:**

| Gì | Ở đâu |
|---|---|
| Game, tin tức (cả nháp, game ẩn, tin hẹn giờ) | Bucket R2 **riêng tư** `orostride-cms`: `games/<id>.json`, `news/<uuid>.json` |
| Bản công khai cho website | `cdn.orostride.com/catalog/games.json`, `catalog/news.json`: Worker sinh lại **mỗi lần bấm Save**, chỉ gồm game đang hiện và tin đã tới giờ đăng |
| Ảnh | Bucket R2 công khai `orostride-games` (`cdn.orostride.com/media/…`) |

Website đọc thẳng hai file này; Cloudflare cache chúng 60 giây, nên thay đổi hiện trên web trong khoảng 1 phút.

**Ảnh** (cover, banner, icon, screenshot, ảnh trong bài) được CMS tự nén sang WebP rồi upload lên
`cdn.orostride.com/media/…` — băng thông R2 miễn phí nên bao nhiêu lượt xem cũng không tốn tiền.
Nút **Library** cạnh mỗi ô ảnh cho chọn lại ảnh đã upload thay vì upload lại.

Thay hay gỡ ảnh trên CMS **không xoá file cũ** (phòng trường hợp chưa bấm Save, hoặc ảnh dùng ở nhiều chỗ).
Cuối trang **Games** có mục **Clean up storage**: quét ảnh không còn game hay tin tức nào dùng, hiện số lượng để xác nhận rồi mới xoá.
Ảnh xoá ngay, nên **bấm Save** game / tin đang sửa trước: ảnh đã upload mà chưa Save cũng bị tính là không dùng.

## Thông tin game

CMS → **Games** → **New game** (hoặc chọn game có sẵn): tên, tagline, mô tả, ảnh, thể loại, ngày phát hành…

- **Description**: soạn như bài viết (đậm, tiêu đề, gạch đầu dòng…). Mẹo: tiêu đề "Key features" + danh sách.
- **Trailer**: link YouTube (`youtube.com/watch?v=…`, `youtu.be/…`) hoặc link https tới file `.mp4` / `.webm`.
  Hiện đầu mục Media trên trang game; trình phát YouTube chỉ tải khi người xem bấm phát.
- **Store links**: tối đa 3 nút (Steam, itch.io…). Nút đầu là nút đỏ chính, các nút sau nằm cạnh. Để trống thì
  trang game chỉ giới thiệu. Link phải bắt đầu bằng `https://`. (Ô "Game link" cũ tự chuyển thành nút đầu khi mở game.)
- **Status**: In development / Coming soon / Demo available / Released — nhãn trên thẻ và trang game.
  Để *Automatic* thì tự suy ra từ ngày phát hành (Coming soon / New).
- **Platforms**: Windows, Web demo, macOS, Linux, Controller support — hiện thành biểu tượng.
- **Visible on the website**: tắt để ẩn game (ví dụ trước khi công bố).
- **Featured**: hiện ở ô lớn trên trang chủ.
- **Delete game permanently** (cuối trang, gõ id game): xoá thông tin game, ảnh và tin tức của game.
  **Không lấy lại được** — chỉ muốn tạm gỡ thì tắt *Visible on the website*.

## Cài đặt lần đầu (làm một lần)

### 1. Bucket riêng cho nội dung CMS

```bash
npx.cmd wrangler r2 bucket create orostride-cms
```

Bucket này **không bật public access** (không gắn tên miền): chỉ Worker CMS đọc được.

### 2. Bật Cloudflare Access cho admin.orostride.com

1. Cloudflare dashboard → **Zero Trust** (lần đầu: chọn tên team, ví dụ `orostride`, gói **Free**, tối đa 50 người).
2. **Access → Applications → Add an application → Self-hosted**:
   - Application domain: `admin.orostride.com`
   - Policy: **Allow**, Include → **Emails** → email của bạn (và của biên tập viên khác).
   - Login method: **One-time PIN** (mã gửi qua email) — có thể thêm Google nếu muốn.
3. Mở application vừa tạo → **Overview** → copy **Application Audience (AUD) Tag**.
4. Điền vào `apps/admin/wrangler.jsonc`:
   - `ACCESS_TEAM_DOMAIN`: `<tên team>.cloudflareaccess.com` (Zero Trust → Settings → Custom Pages hiện tên team)
   - `ACCESS_AUD`: tag vừa copy
5. `npm.cmd run deploy:admin`.

Thêm / bỏ người dùng CMS: sửa danh sách email trong policy của application (không cần deploy lại).
Đăng xuất: nút cạnh email ở cuối cột trái (trang `/cdn-cgi/access/logout`).

### 3. CORS cho cdn.orostride.com

orostride.com là web tĩnh: trình duyệt đọc `cdn.orostride.com/catalog/*.json` trực tiếp, nên bucket
`orostride-games` phải cho phép orostride.com. Cloudflare dashboard → **R2** → `orostride-games` →
**Settings** → **CORS Policy** → **Add CORS policy**, dán:

```json
[
  {
    "AllowedOrigins": ["https://orostride.com", "https://www.orostride.com"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

Thiếu bước này thì trang Games / News trên orostride.com báo "We couldn't load this right now".

## Viết bài

- **Tin tức → Viết bài mới**: tiêu đề, tóm tắt, ảnh bìa, chọn game (hoặc tin chung), nội dung.
- Trình soạn thảo: tiêu đề lớn/nhỏ, đậm, nghiêng, gạch chân, danh sách, trích dẫn, link, ảnh.
  Ảnh có thể **kéo thả** hoặc **dán (Ctrl+V)** thẳng vào bài.
- **Preview as on the website** trước khi đăng.
- **Lưu nháp** (khách chưa thấy) · **Đăng bài** · đặt *Ngày đăng* ở tương lai → **hẹn giờ**
  (Worker kiểm tra mỗi 15 phút, nên bài lên trong vòng 15 phút sau giờ hẹn).

## Bảo mật

- Chỉ email có trong policy Cloudflare Access mới mở được CMS. Worker kiểm tra lại chữ ký JWT của Access
  ở mỗi request `/api`, nên gọi thẳng API mà không qua Access cũng bị chặn.
- Nháp và tin hẹn giờ chỉ nằm trong bucket riêng `orostride-cms`, không bao giờ có trong file công khai.
- Hai người cùng sửa một game / tin: người lưu sau được báo "changed in another tab" thay vì ghi đè mất.
- Website lọc HTML bài viết (chỉ giữ chữ, link, ảnh http/https) — script hay mã độc chèn vào bài
  không chạy được.

## Cách CMS chạy trên Cloudflare

Một Cloudflare Worker (`apps/admin/worker/index.ts`, cấu hình `apps/admin/wrangler.jsonc`) phục vụ
giao diện CMS và API `/api/*` (game, tin tức, ảnh):

- Worker ghi vào bucket R2 `orostride-games` (công khai) và `orostride-cms` (riêng tư) qua binding — không
  có key R2 nào trong trình duyệt hay Worker.
- Đăng nhập: Cloudflare Access (xem trên). Worker xác minh JWT `Cf-Access-Jwt-Assertion`.
- Cron mỗi 15 phút (`triggers` trong `wrangler.jsonc`): có tin hẹn giờ vừa tới giờ thì sinh lại `catalog/news.json`.

### Deploy bản mới của CMS

```bash
npx.cmd wrangler login                    # một lần trên mỗi máy
npm.cmd run deploy:admin                  # build + deploy lên admin.orostride.com (chạy ở gốc repo)
```

### Chạy trên máy để sửa CMS

```bash
npm.cmd run api -w @launcher/admin    # Worker ở cổng 8787, R2 GIẢ LẬP trong <ORO_WORK_DIR>/wrangler
npm.cmd run admin                     # CMS ở http://localhost:5174 (gọi /api qua Worker ở trên)
```

Chạy trên máy thì **không cần đăng nhập** (Worker bỏ qua Access khi `CDN_URL` là localhost) và mọi thứ ghi
vào R2 giả lập. File công khai ở `http://localhost:8787/catalog/games.json`.
