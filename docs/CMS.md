# Orostride CMS — tin tức, thông tin game, đăng bản build

**https://admin.orostride.com** — trang web nội bộ (`apps/admin`) để studio viết bài, sửa thông tin
game và **đăng bản build game** mà không cần terminal hay Supabase dashboard. Thông tin game và tin
tức nằm ở project Supabase của launcher; ảnh và file game ở R2 (`cdn.orostride.com`).

**Ảnh** (cover, banner, icon, screenshot, ảnh trong bài) được CMS tự nén sang WebP rồi upload lên
`cdn.orostride.com/media/…` — băng thông R2 miễn phí nên bao nhiêu lượt xem cũng không tốn tiền. Ảnh cũ
đăng trước đây còn nằm ở Supabase Storage (gói miễn phí chỉ ~5 GB băng thông/tháng): trang **Games** sẽ
hiện nút **Move images to the CDN** để chuyển hết trong một lần bấm (chạy lại được nếu bị ngắt giữa chừng).

Thay hay gỡ ảnh trên CMS **không xoá file cũ** (phòng trường hợp chưa bấm Save, hoặc ảnh dùng ở nhiều chỗ).
Cuối trang **Games** có mục **Clean up storage**: quét ảnh không còn game hay tin tức nào dùng (trên CDN
và ảnh cũ còn sót ở Supabase) và file game không còn phiên bản nào dùng, hiện số lượng để xác nhận rồi mới xoá.
Ảnh xoá ngay, nên **bấm Save** game / tin đang sửa trước: ảnh đã upload mà chưa Save cũng bị tính là không dùng.
File game cũng xoá ngay, nên đừng bấm trong lúc đang upload build. Mỗi lần đăng hoặc xoá phiên bản, CMS cũng tự
dọn file game thừa (lần tự dọn giữ lại file upload trong 1 giờ gần nhất, phòng bản đang upload dở ở tab khác).

## Đăng bản build game (cho GD)

1. Mở **admin.orostride.com** → đăng nhập → **Games** → chọn game → **Builds & releases**.
   (Game mới: tạo ở **New game** trước, điền thông tin, bật *Visible* khi muốn hiện trong Store.)
2. **Kéo thả thư mục build Unity** vào khung (thư mục chứa file `.exe` và `_Data`), hoặc bấm
   **Choose folder**. Thư mục `*_BurstDebugInformation_DoNotShip` tự được bỏ qua.
3. Kiểm tra **Version** (tự gợi ý số tiếp theo) và **Game executable** → **Publish**.
4. Đợi thanh tiến trình chạy hết, **giữ tab mở**. Chỉ những file thay đổi so với các bản trước mới
   được upload. Người chơi thấy nút **Update** trong vài phút.

- Tắt *Make it the current version right away* → bản build được upload nhưng chưa phát hành; thử xong
  bấm **Make current** trong danh sách.
- Bản mới bị lỗi → bấm **Roll back to this** ở bản cũ trong danh sách.
- Mỗi lần đăng phải dùng số phiên bản mới (kể cả khi bản cũ cùng số đã bị xoá thì cũng nên tăng số).

### Xoá bản cũ / xoá cả game

- **Thùng rác** cạnh một phiên bản: xoá bản đó (không xoá được bản *Current*). Người chơi không bị
  ảnh hưởng — launcher luôn cập nhật lên bản Current — chỉ là không rollback về bản đó được nữa.
  Nên giữ 2–3 bản gần nhất.
- **Delete all builds** (cuối trang, phải gõ id game): xoá mọi phiên bản và **ẩn game khỏi Store**.
  Thông tin game và danh sách người sở hữu vẫn giữ, đăng build mới là game sống lại. Người đã cài vẫn
  chơi bản trên máy nhưng không tải lại / sửa file / cập nhật được.
- File trên R2 được lưu theo hash và dùng chung giữa các phiên bản (và giữa các game có file giống
  nhau), nên xoá phiên bản chỉ dọn những file **không còn bản nào dùng**. File mới upload trong 1 giờ
  gần nhất được giữ lại (có thể thuộc bản đang upload dở) và sẽ được dọn ở lần đăng / xoá sau, hoặc
  ngay khi bấm **Clean up storage** trên trang Games.

### Xoá hẳn game demo / game đăng thử

CMS → **Games** → chọn game → cuối trang **Delete game permanently** → gõ id game → **Delete game**.
Xoá: mọi bản build trên R2, thông tin game, ảnh của game, tin tức của game, danh sách người sở hữu.
**Không lấy lại được** — game thật muốn gỡ thì dùng *Delete all builds* (giữ người sở hữu).
Cần chạy `supabase/migrations/20261105000000_delete_game.sql` trong SQL Editor một lần trước.

## Cập nhật launcher

1. Lập trình viên build: `npm.cmd run dist` (ở `E:\Launcher`, `.env` có `ORO_CDN_URL`), nhớ tăng
   `version` trong `apps/launcher/package.json` trước. File ra ở `<ORO_WORK_DIR>\builds\launcher`.
2. CMS → **Launcher** → kéo thả thư mục `builds\launcher` vào → **Publish launcher x.y.z**.
   CMS kiểm tra file cài khớp `latest.yml` và phiên bản cao hơn bản hiện hành, upload file cài, rồi mới
   đổi `latest.yml`. Launcher đã cài tự tải bản mới ở nền và cài khi khởi động lại.
3. Launcher **không rollback được** (chỉ cập nhật lên số cao hơn): bản lỗi thì phát hành bản mới.
   Xoá bản cũ bằng thùng rác; người đang ở bản đó sẽ tải nguyên file cài thay vì chỉ phần thay đổi.

Cách cũ vẫn dùng được: `npm.cmd run release:launcher -- --target r2` (tự tăng số, build và upload).

Đăng bằng CLI (`npm.cmd run publish-game -- ... --target r2`, xem PUBLISHING.md) vẫn dùng được
song song; hai cách tạo ra cùng một kiểu dữ liệu trên R2.

## Cài đặt lần đầu (làm một lần)

1. **Supabase → SQL Editor**: chạy `supabase/migrations/20261104010000_cms.sql`
   (bảng `admins`, cột `body_html`, quyền ghi cho admin, bucket ảnh `media`).
2. **Supabase → Authentication → URL Configuration → Redirect URLs**: thêm
   `https://admin.orostride.com` và `http://localhost:5174/**` (bản chạy trên máy).
3. Mở CMS, **đăng nhập một lần bằng Google**. Màn hình sẽ báo chưa có quyền admin.
4. **SQL Editor**: chạy `supabase/add-admin.sql` (đổi email nếu cần) → tải lại trang CMS.

Thêm biên tập viên khác: họ đăng nhập CMS một lần, rồi chạy lại `add-admin.sql` với email của họ.

## Viết bài

- **Tin tức → Viết bài mới**: tiêu đề, tóm tắt, ảnh bìa, chọn game (hoặc tin chung), nội dung.
- Trình soạn thảo: tiêu đề lớn/nhỏ, đậm, nghiêng, gạch chân, danh sách, trích dẫn, link, ảnh.
  Ảnh có thể **kéo thả** hoặc **dán (Ctrl+V)** thẳng vào bài.
- **Xem trước như trong launcher** trước khi đăng.
- **Lưu nháp** (người chơi chưa thấy) · **Đăng bài** · đặt *Ngày đăng* ở tương lai → **hẹn giờ**.
- Launcher hiện bài mới trong vòng 1 giờ khi cửa sổ đang mở (6 giờ khi nằm dưới khay), hoặc ngay khi mở lại launcher.

## Bảo mật

- Chỉ tài khoản có trong bảng `admins` mới thêm/sửa/xoá được — database (RLS) kiểm tra mỗi lần
  ghi, nên dù ai đó có code CMS cũng không sửa được dữ liệu.
- Launcher lọc HTML bài viết (chỉ giữ chữ, link, ảnh http/https) — script hay mã độc chèn vào bài
  không chạy được.
- Admin đăng nhập launcher sẽ thấy cả game đang ẩn (tiện kiểm tra trước khi ra mắt).

## Cách CMS chạy trên Cloudflare

Một Cloudflare Worker (`apps/admin/worker/index.ts`, cấu hình `apps/admin/wrangler.jsonc`) phục vụ
giao diện CMS và API `/api/*` để đăng bản build:

- Worker ghi vào bucket R2 `orostride-games` qua binding — không có key R2 nào trong trình duyệt hay Worker.
- Mỗi request `/api` phải kèm token đăng nhập Supabase; Worker hỏi Supabase `is_admin()` nên chỉ
  tài khoản trong bảng `admins` đăng được build.
- Trình duyệt tự tính sha256 từng file; file ≤ 64 MB upload một lần (R2 kiểm tra lại hash), file lớn
  hơn chia phần 64 MB. Worker chỉ ghi manifest sau khi chắc chắn mọi file đã có trên R2.

### Deploy bản mới của CMS

```bash
npx.cmd wrangler login                    # một lần trên mỗi máy
npm.cmd run deploy:admin                  # build + deploy lên admin.orostride.com (chạy ở gốc repo)
```

### Chạy trên máy để sửa CMS

```bash
npm.cmd run api -w @launcher/admin    # Worker ở cổng 8787, R2 GIẢ LẬP trong <ORO_WORK_DIR>/wrangler (xoá là dọn file ngay)
npm.cmd run admin                     # CMS ở http://localhost:5174 (gọi /api qua Worker ở trên)
```
