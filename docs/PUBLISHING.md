# Phát hành game bằng publisher

## Phát hành bản launcher mới (người chơi tự cập nhật)

```bash
npm.cmd run release:launcher                    # 0.1.1 → 0.1.2, build, upload lên dev-cdn
npm.cmd run release:launcher -- --version 0.2.0
npm.cmd run release:launcher -- --target r2     # khi đã có R2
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
`published_at` ở tương lai để hẹn giờ đăng). Launcher tự thấy thay đổi khi người chơi quay lại
cửa sổ, hoặc tối đa sau 5 phút. Cấu trúc bảng: `supabase/migrations/`.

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

1. Tạo bucket trên Cloudflare (R2 → Create bucket), ví dụ `orostride-games`.
2. R2 → Manage API tokens → tạo token quyền **Object Read & Write** cho bucket đó.
3. Copy `.env.example` thành `.env` ở gốc repo và điền thông tin (file `.env` không được commit).
4. Gắn custom domain hoặc bật public URL cho bucket để launcher tải được, ví dụ `https://cdn.orostride.com`.
5. Phát hành bằng `--target r2`.

Cache: file nội dung và `manifest.json` được đặt `immutable` (cache vĩnh viễn, vì tên theo hash /
phiên bản không bao giờ đổi nội dung); `latest.json` đặt `no-cache` để người chơi thấy bản mới ngay.
