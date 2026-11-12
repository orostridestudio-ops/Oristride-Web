# Orostride Launcher

Launcher cài trên máy để phát hành game của Orostride Studio, cùng CMS web và các công cụ phát hành.

| Phần | Ở đâu |
|---|---|
| Launcher (Electron) | `apps/launcher` |
| CMS: tin tức, thông tin game, đăng build, cập nhật launcher | `apps/admin` → **https://admin.orostride.com** |
| Website studio (game, tin tức — đăng trên CMS là hiện), Privacy, Terms | `apps/web` → **https://orostride.com** |
| Kho file game và bản cập nhật launcher | Cloudflare R2 → **https://cdn.orostride.com** |
| Danh sách game, tin tức | File JSON trên R2 (CMS lưu ở bucket riêng `orostride-cms`, công khai ở `cdn.orostride.com/catalog/`) |
| Đăng nhập CMS | Cloudflare Access (người chơi không cần tài khoản) |
| Logo Orostride Studio | `branding/` (dựng bằng `tools/branding`) |

Tài liệu chi tiết: [Kiến trúc](docs/ARCHITECTURE.md) · [Phát hành game và R2](docs/PUBLISHING.md) ·
[CMS](docs/CMS.md)

> **Windows / PowerShell:** gõ `npm.cmd` thay cho `npm` (PowerShell chặn `npm.ps1`). Mọi lệnh
> bên dưới chạy ở thư mục gốc `E:\Launcher`. Tham số cho script đặt sau `--`, ví dụ
> `npm.cmd run publish-game -- --help`.

---

## Bảng lệnh nhanh

| Việc cần làm | Lệnh |
|---|---|
| Cài thư viện (lần đầu, hoặc sau khi `git pull`) | `npm.cmd install` |
| Chạy launcher để sửa code (tự tải lại) | `npm.cmd run dev` |
| Kiểm tra lỗi TypeScript toàn bộ dự án | `npm.cmd run typecheck` |
| **Phát hành bản launcher mới** (người chơi tự cập nhật) | `npm.cmd run release:launcher -- --target r2` |
| Chỉ build file cài launcher (không phát hành) | `npm.cmd run dist` |
| **Phát hành bản build game** bằng dòng lệnh | `npm.cmd run publish-game -- --game <id> --version <x.y.z> --dir <thư mục> --target r2` |
| Rollback game về bản cũ | `npm.cmd run publish-game -- --game <id> --set-latest <x.y.z> --target r2` |
| Kiểm tra cấu hình R2 | `npm.cmd run r2:check` |
| **Deploy CMS** lên admin.orostride.com | `npm.cmd run deploy:admin` |
| **Deploy orostride.com** (website, nút tải launcher `/download`) | `npm.cmd run deploy:web` |
| Chạy orostride.com trên máy | `npm.cmd run web` |
| Chạy CMS trên máy | `npm.cmd run admin` (+ `npm.cmd run admin:api`) |
| Xuất lại logo và icon | `npm.cmd run branding` |
| Chạy kho game giả trên máy (dev-cdn) | `npm.cmd run cdn` |
| Tạo game mẫu để thử | `npm.cmd run samples -- --clean --publish first` |

GD và người không code thì dùng **CMS** (https://admin.orostride.com) để đăng build game và
cập nhật launcher; không cần lệnh nào ở trên.

---

## Cài đặt lần đầu trên một máy

```bash
npm.cmd install
```

Tạo file **`.env`** ở gốc repo (copy từ `.env.example`). File này **không được commit**: nó chứa key R2.

| Biến | Ý nghĩa |
|---|---|
| `ORO_WORK_DIR` | Thư mục chứa file build và dữ liệu dev, **ngoài dự án**. Ví dụ `D:\Oro\dev` |
| `ORO_CDN_URL` | Địa chỉ kho game mà launcher tải về: `https://cdn.orostride.com`. Bỏ trống = dev-cdn trên máy |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Key Cloudflare R2 cho publisher (xem [PUBLISHING.md](docs/PUBLISHING.md)) |

Trong `ORO_WORK_DIR`:
- `cdn/`: dữ liệu dev-cdn
- `samples/`: game mẫu
- `builds/launcher/`: file cài launcher
- `wrangler/`: R2 giả lập của CMS khi chạy trên máy

Muốn deploy CMS từ máy này thì đăng nhập Cloudflare một lần:

```bash
npx.cmd wrangler login
```

---

## Launcher (`apps/launcher`)

```bash
npm.cmd run dev                          # chạy launcher bản dev, sửa code là tự tải lại
npm.cmd run build                        # chỉ biên dịch (kiểm tra build có lỗi không)
npm.cmd run dist                         # build + đóng gói file cài vào <ORO_WORK_DIR>\builds\launcher
npm.cmd run dist:dir -w @launcher/app    # chỉ thư mục chạy được (win-unpacked), không đóng gói
```

- Bản dev dùng thư mục dữ liệu riêng `%APPDATA%\Orostride Launcher (dev)`, nên chạy được song song
  với launcher đã cài và không đụng vào cài đặt hay game đã cài của bản thật.
- Launcher build ra tải game và tự cập nhật từ `ORO_CDN_URL` (gắn vào lúc build).

### Phát hành bản launcher mới

```bash
npm.cmd run release:launcher -- --target r2                  # tăng số bản vá (0.1.8 → 0.1.9), build, upload
npm.cmd run release:launcher -- --target r2 --version 0.2.0  # tự chọn số phiên bản
npm.cmd run release:launcher -- --target r2 --skip-build     # upload bản đã build sẵn, không build lại
npm.cmd run release:launcher                                 # lên dev-cdn trên máy (khi ORO_CDN_URL để trống)
```

Script upload file cài, `.blockmap` rồi mới tới `latest.yml`. Launcher đã cài sẽ tự tải bản mới
(lúc mở launcher, rồi tối đa mỗi ngày một lần; trong Settings có nút kiểm tra ngay), rồi hiện nút **Restart to update**. Sau khi phát hành,
**nhớ commit** thay đổi số phiên bản trong `apps/launcher/package.json`.

Cách khác: chạy `npm.cmd run dist`, rồi vào CMS → **Launcher** → kéo thư mục `builds\launcher` vào.

---

## Game

### Đăng bản build bằng CMS (khuyên dùng)

CMS → **Games** → chọn game → **Builds & releases** → kéo thư mục build Unity vào → **Publish**.
Ở đó cũng có rollback, xoá bản cũ, xoá hết build, và (trang sửa game) xoá hẳn game demo.
Xem [docs/CMS.md](docs/CMS.md).

### Đăng bằng dòng lệnh (publisher)

```bash
npm.cmd run publish-game -- --game sky-raiders --version 1.0.1 --dir "D:\Builds\SkyRaiders" --target r2
```

| Tuỳ chọn | Ý nghĩa |
|---|---|
| `--game <id>` | Mã game, giống id trong CMS (chữ thường, gạch ngang) |
| `--version <x.y.z>` | Số phiên bản mới |
| `--dir <thư mục>` | Thư mục build (chứa file `.exe`) |
| `--target r2` | Upload lên Cloudflare R2. Bỏ đi = dev-cdn trên máy |
| `--exe <file>` | Chỉ định file chạy khi thư mục có nhiều `.exe` |
| `--dry-run` | Chỉ tính toán xem cần upload bao nhiêu, không upload |
| `--no-latest` | Upload nhưng chưa phát hành (để thử trước) |
| `--set-latest <x.y.z>` | Không upload; chuyển bản hiện hành về một bản đã có (**rollback**) |
| `--force` | Ghi đè một phiên bản đã tồn tại |
| `--cdn-root <thư mục>` | Thư mục kho khi không dùng `--target r2` |
| `-h`, `--help` | Hướng dẫn đầy đủ |

Chỉ những file thay đổi so với các bản trước mới được upload.

### Kiểm tra R2

```bash
npm.cmd run r2:check
```

Lệnh này upload thử, tải lại qua `https://cdn.orostride.com`, thử tải một đoạn (Range) rồi xoá file thử.

---

## CMS (`apps/admin`)

```bash
npm.cmd run deploy:admin     # build + deploy lên https://admin.orostride.com (cần wrangler login)
npm.cmd run admin            # CMS trên máy ở http://localhost:5174
npm.cmd run admin:api        # API phát hành (Worker) trên máy, cổng 8787, R2 GIẢ LẬP
```

Khi sửa CMS trên máy, chạy cả `admin` và `admin:api` (hai cửa sổ terminal). Bản trên máy ghi vào
R2 giả lập trong `<ORO_WORK_DIR>\wrangler`, không đụng vào kho thật.

Chạy trên máy thì không cần đăng nhập; trên mạng CMS được bảo vệ bằng Cloudflare Access (cài đặt lần đầu: [CMS.md](docs/CMS.md)).

---

## Logo (`tools/branding`)

```bash
npm.cmd run branding
```

Dựng lại toàn bộ logo từ `tools/branding/src/build.ts`: SVG, PNG 16→2048px và `.ico` vào
`branding/`, đồng thời **chép icon vào launcher** (file `.exe`, file cài, cửa sổ, khay hệ thống, logo
trong giao diện) **và CMS** (logo, favicon). Đổi màu hay hình thì sửa file đó rồi chạy lại.

Có hai bộ icon, phân biệt bằng tên file:

| File | Hình | Dùng cho |
|---|---|---|
| `orostride-launcher-icon-*`, `orostride-launcher.ico` | Núi + mũi tên, ô tối | Launcher: file `.exe`, file cài, cửa sổ, khay hệ thống, logo trong app |
| `orostride-studio-icon-*`, `orostride-studio.ico`, `png/orostride-avatar-1024.png` | Núi + chữ O | Studio: CMS (logo, favicon), ảnh đại diện mạng xã hội |

Launcher có **icon riêng** (`orostride-launcher-icon.svg`, `orostride-launcher.ico`): núi đỏ với mũi
tên trắng hướng lên trên ô tối, để không trùng với icon studio (núi có chữ O, dùng cho CMS, mạng xã
hội) và icon Orostride Engine (núi tràn qua bánh răng).
Icon mới chỉ hiện ở launcher của người chơi sau khi **phát hành bản launcher mới**.

```bash
npm.cmd run branding -- --color "#0B2C63" --out D:\Oro\logo-thu   # thử màu khác, không chép vào app
```

---

## Kho game trên máy (khi chưa cần R2)

Để trống `ORO_CDN_URL` trong `.env`, rồi:

```bash
npm.cmd run samples -- --clean --publish first   # tạo 2 game mẫu (bố cục Unity) + phát hành bản đầu
npm.cmd run samples -- --publish all             # phát hành cả bản thứ hai (để thử cập nhật)
npm.cmd run cdn                                  # server kho ở http://localhost:8080
npm.cmd run cdn -- --throttle 2mb                # giả lập mạng chậm (thử thanh tiến trình, tạm dừng)
npm.cmd run cdn -- --port 9000 --root D:\cdn     # đổi cổng / thư mục kho
```

---

## Cấu trúc thư mục

```
apps/launcher      Launcher Electron (main process, preload, giao diện React)
apps/admin         CMS (React) + Cloudflare Worker (worker/) phục vụ admin.orostride.com
apps/web           orostride.com: website studio (game, tin tức), Privacy, Terms
packages/shared    Kiểu dữ liệu và quy tắc phát hành dùng chung
tools/publisher    publish-game, release:launcher, r2:check
tools/dev-cdn      Kho file giả trên máy
tools/sample-games Game mẫu để thử
tools/branding     Dựng logo
branding/          Logo đã xuất (SVG, PNG, ICO)
docs/              Tài liệu
```
