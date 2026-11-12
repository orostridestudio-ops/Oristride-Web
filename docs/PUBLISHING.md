# Phát hành game bằng publisher

## Phát hành bản launcher mới (người chơi tự cập nhật)

```bash
npm.cmd run release:launcher                    # 0.1.1 → 0.1.2, build, upload lên dev-cdn
npm.cmd run release:launcher -- --version 0.2.0
npm.cmd run release:launcher -- --target r2     # lên R2 (xem mục Lên Cloudflare R2)
```

Script tăng số phiên bản trong `apps/launcher/package.json`, build file cài và upload
`launcher/OrostrideLauncher-Setup-x.y.z.exe`, `.blockmap`, rồi `launcher/latest.yml` lên kho.
Launcher đã cài kiểm tra lúc mở và mỗi 2 giờ, tự tải bản mới ở nền, hiện nút
**Restart to update** trên thanh trên cùng; không bấm thì bản mới tự cài khi thoát launcher.
Nhớ commit thay đổi số phiên bản sau khi phát hành.

Khi phát triển hằng ngày thì không cần phát hành: `npm.cmd run dev` tự tải lại khi sửa code.

## Thêm một game mới vào launcher (2 bước)

1. **CMS → Games → New game** (hoặc Supabase Table Editor): điền id (chữ thường, gạch ngang, ví dụ
   `star-quest`), tên, mô tả, ảnh, ảnh chụp màn hình, ngày phát hành, giá. Bật *Visible* khi muốn
   hiện trong Store.
2. **Phát hành bản build** bằng publisher với **cùng `id`**:
   `npm.cmd run publish-game -- --game star-quest --version 1.0.0 --dir <thư mục build>`

Tin tức: **Table Editor → `news` → Insert row** (`game_id` để trống = tin chung; đặt
`published_at` ở tương lai để hẹn giờ đăng). Launcher tự thấy thay đổi trong vòng 1 giờ khi
cửa sổ đang mở (6 giờ khi nằm dưới khay), hoặc ngay khi mở lại launcher. Cấu trúc bảng: `supabase/migrations/`.

## Publisher

Publisher đưa một bản build game (thư mục chứa file `.exe`) lên kho chứa: tính sha256
từng file, chỉ upload file chưa có, ghi `manifest.json`, cuối cùng mới đổi `latest.json`.
Người chơi chỉ thấy bản mới khi mọi file đã lên đủ.

## Lúc phát triển (dev-cdn trên máy)

```bash
npm run cdn
```

Lệnh trên chạy server ở `http://localhost:8080`, phục vụ thư mục `<ORO_WORK_DIR>/cdn` (xem README). Thêm `-- --throttle 2mb`
nếu muốn giả lập mạng chậm để test thanh tiến trình và tạm dừng.

Phát hành một bản build:

```bash
npm run publish-game -- --game sky-raiders --version 1.0.1 --dir "D:\Builds\SkyRaiders"
```

| Tuỳ chọn | Ý nghĩa |
|---|---|
| `--exe SkyRaiders.exe` | Chỉ định file chạy, khi thư mục gốc có nhiều `.exe` (`UnityCrashHandler64.exe` tự được bỏ qua) |
| `--dry-run` | Chỉ báo cần upload bao nhiêu, không upload |
| `--no-latest` | Upload trước nhưng chưa phát hành (để QA thử) |
| `--set-latest 1.0.0` | Không upload; trỏ bản mới nhất về một phiên bản đã có — dùng để **rollback** |
| `--force` | Ghi đè một phiên bản đã tồn tại (bình thường bị chặn) |
| `--target r2` | Upload lên Cloudflare R2 thay vì dev-cdn |

Publisher tự bỏ qua thư mục Unity không được phát hành:
`*_BurstDebugInformation_DoNotShip`, `*_BackUpThisFolder_ButDontShipItWithYourGame`.

## Game mẫu

```bash
npm run samples -- --clean --publish first
```

Lệnh trên tạo 2 game giả theo bố cục build Unity tại `<ORO_WORK_DIR>/samples` (mỗi game 2 phiên bản) và phát hành
bản đầu của mỗi game lên dev-cdn. File `.exe` giả mở một cửa sổ hiện phiên bản và token
nhận được qua `--oro-token=...`, và ghi lại mỗi lần chạy vào `launch-log.txt`.

Để test cập nhật, phát hành bản thứ hai:

```bash
npm run publish-game -- --game sky-raiders --version 1.0.1 --dir D:\Oro\dev\samples\sky-raiders\1.0.1
```

Bản 1.0.1 sửa 2 file, thêm 1 file, xoá 1 file so với 1.0.0 → publisher chỉ upload 4 file (~23 MB),
dùng lại 8 file (~47 MB).

## Lên Cloudflare R2

R2 không tính phí băng thông tải về (egress), chỉ tính dung lượng lưu (10 GB đầu miễn phí) và số lượt
gọi API — hợp với launcher vì người chơi tải nhiều.

### Cài đặt một lần

1. **Tạo bucket**: Cloudflare dashboard → **R2 Object Storage** → **Create bucket**, tên `orostride-games`,
   Location: Automatic. (Lần đầu dùng R2 phải bấm kích hoạt và thêm phương thức thanh toán, dù dùng trong hạn miễn phí.)
2. **Bật tải công khai** (bucket → **Settings** → **Public access**), chọn một trong hai:
   - **Custom domain** (nên dùng khi phát hành thật): cần domain đang quản lý DNS trên Cloudflare,
     ví dụ `cdn.orostride.com`. Có cache CDN, không giới hạn lượt tải.
   - **R2.dev subdomain** (để thử): bấm *Allow access*, được địa chỉ `https://pub-xxxx.r2.dev`.
     Cloudflare giới hạn tốc độ địa chỉ này, không dùng cho người chơi thật.
3. **Tạo API token**: R2 Object Storage → **Manage API tokens** → **Create API token** →
   quyền **Object Read & Write**, áp dụng cho bucket `orostride-games`. Copy *Access Key ID* và
   *Secret Access Key* (chỉ hiện một lần). *Account ID* nằm ở trang R2 Overview.
4. **Điền `.env`** ở gốc repo (xem `.env.example`): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, và `ORO_CDN_URL` = địa chỉ công khai ở bước 2.
5. **Kiểm tra**: `npm.cmd run r2:check` — upload thử, tải lại qua địa chỉ công khai, thử tải một đoạn
   (Range), rồi xoá file thử.

### Phát hành

```bash
npm.cmd run publish-game -- --game sky-raiders --version 1.0.0 --dir <thư mục build> --target r2
npm.cmd run release:launcher -- --target r2
```

`ORO_CDN_URL` được **gắn vào launcher lúc build**: launcher build sau khi đặt biến này tải game và tự
cập nhật từ R2; launcher build trước đó vẫn trỏ về `localhost:8080`, nên người đang dùng bản cũ phải cài
lại một lần bằng file cài mới. `release:launcher` báo lỗi nếu `--target` không khớp `ORO_CDN_URL`
(ví dụ build trỏ về R2 mà upload lên dev-cdn).

Muốn quay lại dev-cdn trên máy để thử: xoá (hoặc comment) dòng `ORO_CDN_URL` trong `.env`.

Cache: file nội dung và `manifest.json` được đặt `immutable` (cache vĩnh viễn, vì tên theo hash /
phiên bản không bao giờ đổi nội dung); `latest.json` và `latest.yml` đặt `no-cache` để người chơi thấy
bản mới ngay.

Bảo mật: `R2_SECRET_ACCESS_KEY` chỉ nằm trong `.env` trên máy người phát hành, không bao giờ nằm trong
launcher. Launcher chỉ đọc qua địa chỉ công khai.
