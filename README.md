# Orostride Studio — website và CMS

Website giới thiệu game của Orostride Studio (web tĩnh) và CMS để viết tin, sửa thông tin game.
Không còn launcher cài trên máy: mỗi game có trang giới thiệu, nút **Get the game** (nếu có) dẫn
sang nơi khác như itch.io hay Steam.

| Phần | Ở đâu |
|---|---|
| Website studio (game, tin tức), Privacy, Terms — **web tĩnh** | `apps/web` → **https://orostride.com** |
| CMS: tin tức, thông tin game, ảnh | `apps/admin` → **https://admin.orostride.com** |
| Ảnh và dữ liệu công khai (`catalog/*.json`) | Cloudflare R2 `orostride-games` → **https://cdn.orostride.com** |
| Nội dung CMS (cả nháp) | Bucket R2 riêng tư `orostride-cms` |
| Đăng nhập CMS | Cloudflare Access |
| Logo Orostride Studio | `branding/` (dựng bằng `tools/branding`) |

Tài liệu chi tiết: [Kiến trúc](docs/ARCHITECTURE.md) · [CMS](docs/CMS.md)

> **Windows / PowerShell:** gõ `npm.cmd` thay cho `npm` (PowerShell chặn `npm.ps1`). Mọi lệnh
> bên dưới chạy ở thư mục gốc `E:\Launcher`.

---

## Bảng lệnh nhanh

| Việc cần làm | Lệnh |
|---|---|
| Cài thư viện (lần đầu, hoặc sau khi `git pull`) | `npm.cmd install` |
| Kiểm tra lỗi TypeScript toàn bộ dự án | `npm.cmd run typecheck` |
| **Deploy orostride.com** | `npm.cmd run deploy:web` |
| **Deploy CMS** lên admin.orostride.com | `npm.cmd run deploy:admin` |
| Chạy orostride.com trên máy | `npm.cmd run web` |
| Chạy CMS trên máy | `npm.cmd run admin` (+ `npm.cmd run admin:api`) |
| Xuất lại logo và icon | `npm.cmd run branding` |

---

## Cài đặt lần đầu trên một máy

```bash
npm.cmd install
npx.cmd wrangler login      # một lần, để deploy được
```

`.env` ở gốc repo (copy từ `.env.example`, không commit) chỉ còn `ORO_WORK_DIR`: nơi để R2 giả lập
của CMS khi chạy trên máy (`<ORO_WORK_DIR>\wrangler`).

---

## Website (`apps/web`) — web tĩnh

```bash
npm.cmd run web          # http://localhost:5175, đọc dữ liệu thật từ cdn.orostride.com
npm.cmd run deploy:web   # build ra apps/web/dist rồi đưa lên Cloudflare (orostride.com)
```

- Mỗi trang là một file HTML (`index.html`, `games/`, `game/`, `news/`, `article/`, `privacy/`, `terms/`).
  Không có code chạy trên server: Cloudflare chỉ phục vụ file trong `dist/`.
- Trình duyệt đọc `https://cdn.orostride.com/catalog/games.json` và `news.json` (CMS sinh ra mỗi lần Save),
  nên sửa trên CMS là website thấy trong khoảng 1 phút, **không cần build lại**.
- Hai file này được Cloudflare cache 60 giây (Cache Rule *Cache catalog JSON* trên zone orostride.com +
  header `s-maxage=60` do CMS ghi), nên lượng người xem bao nhiêu thì R2 cũng chỉ bị đọc khoảng mỗi phút một lần.
  File tĩnh của web thì Cloudflare phục vụ miễn phí, không giới hạn lượt.
- Trang game: `/game/?id=<id>`; bài viết: `/article/?id=<uuid>`. `public/_redirects` chuyển link cũ
  `/games/<id>`, `/news/<id>` sang dạng mới, và `/download` về `/games/`.
- Bucket R2 phải **bật CORS** cho orostride.com (xem [CMS.md](docs/CMS.md#3-cors-cho-cdnorostridecom)).
- Thử với CMS trên máy: chạy `admin:api`, rồi `ORO_WEB_DATA_URL=http://localhost:8787` khi chạy web
  (cấu hình `web-local` trong `.claude/launch.json`).

`dist/` là web tĩnh thuần, nên muốn chuyển sang host khác (Cloudflare Pages, Netlify…) chỉ cần đưa thư
mục đó lên và thêm orostride.com vào CORS của bucket.

---

## CMS (`apps/admin`)

```bash
npm.cmd run deploy:admin     # build + deploy lên https://admin.orostride.com
npm.cmd run admin            # CMS trên máy ở http://localhost:5174
npm.cmd run admin:api        # Worker CMS trên máy, cổng 8787, R2 GIẢ LẬP
```

Khi sửa CMS trên máy, chạy cả `admin` và `admin:api` (hai cửa sổ terminal). Chạy trên máy không cần
đăng nhập; trên mạng CMS được bảo vệ bằng Cloudflare Access. Chi tiết: [CMS.md](docs/CMS.md).

---

## Logo (`tools/branding`)

```bash
npm.cmd run branding
npm.cmd run branding -- --color "#0B2C63" --out D:\Oro\logo-thu   # thử màu khác, không chép vào app
```

Dựng lại toàn bộ logo từ `tools/branding/src/build.ts`: SVG, PNG 16→2048px và `.ico` vào `branding/`,
rồi chép icon vào CMS (logo, favicon) và website (favicon, logo, ảnh chia sẻ). Icon cũ của launcher
(`orostride-launcher-icon-*`) vẫn được xuất vào `branding/` để lưu trữ.

---

## Cấu trúc thư mục

```
apps/web           orostride.com: web tĩnh (game, tin tức), Privacy, Terms
apps/admin         CMS (React) + Cloudflare Worker (worker/) phục vụ admin.orostride.com
packages/shared    Kiểu dữ liệu game / tin tức dùng chung (CMS và website)
tools/branding     Dựng logo
branding/          Logo đã xuất (SVG, PNG, ICO)
docs/              Tài liệu
```
