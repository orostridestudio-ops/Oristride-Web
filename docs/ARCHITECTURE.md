# Kiến trúc Orostride Launcher

## Quyết định đã chốt

| Hạng mục | Lựa chọn |
|---|---|
| App | Electron 45 + React 19 + Tailwind 4, TypeScript, build bằng electron-vite |
| Đóng gói / tự cập nhật | electron-builder (NSIS .exe) + electron-updater |
| Kho file game | Cloudflare R2 (dev: file server chạy trên máy) |
| Backend | Supabase (tài khoản, game, quyền sở hữu, tin tức); CMS và website đọc/ghi cùng project |
| Engine game | Unity, mỗi game < 2 GB |
| Đăng nhập | Supabase Auth, **chỉ Google** (launcher và CMS) — xem [AUTH.md](AUTH.md) |

## Cấu trúc thư mục

```
E:\Launcher
├─ apps/launcher/                 App Electron
│  ├─ electron.vite.config.ts
│  ├─ electron-builder.yml        Cấu hình file cài .exe + kênh tự cập nhật
│  └─ src/
│     ├─ main/                    Main process (Node.js): file, mạng, chạy game
│     │  ├─ index.ts              Tạo cửa sổ, chỉ cho chạy 1 launcher
│     │  ├─ ipc.ts                Đăng ký các handler IPC
│     │  └─ services/
│     │     ├─ config.ts          Địa chỉ kho (ORO_CDN_URL, gắn lúc build), số luồng tải, số lần thử lại
│     │     ├─ catalog.ts         Game/tin tức/quyền sở hữu từ Supabase (+ cache khi mất mạng) + bản mới nhất từ kho
│     │     ├─ cdn.ts             Đọc latest.json / manifest.json từ kho
│     │     ├─ patcher.ts         PatchJob: kiểm tra → tải (Range, thử lại, sha256) → cài
│     │     ├─ installs.ts        Điều phối job, trạng thái game, chơi (truyền token), gỡ
│     │     ├─ registry.ts        installs.json: game nào đã cài, bản nào, ở đâu
│     │     ├─ settings.ts        settings.json: thư mục cài, dung lượng trống
│     │     ├─ paths.ts           safeJoin: chặn đường dẫn độc hại trong manifest
│     │     ├─ shell.ts           Khay hệ thống, thông báo Windows, tiến trình taskbar, hỏi khi thoát
│     │     ├─ windowState.ts     Nhớ kích thước / vị trí cửa sổ
│     │     ├─ auth.ts            Supabase Auth (Google), phiên mã hoá, dùng phiên đã lưu khi mất mạng
│     │     └─ updater.ts         Tự cập nhật launcher
│     ├─ preload/                 Cầu nối an toàn: expose `window.launcher`
│     └─ renderer/                Giao diện React
│        └─ src/{components,pages,state,lib}
├─ apps/admin/                    CMS (React) + Cloudflare Worker: admin.orostride.com
├─ apps/web/                      Website studio + trang tài khoản: orostride.com
├─ packages/shared/               Kiểu dữ liệu và quy tắc phát hành dùng chung (catalog, manifest, IPC)
├─ tools/
│  ├─ publisher/                  CLI: thư mục build → manifest → upload (dev-cdn / R2), rollback, release launcher
│  ├─ dev-cdn/                    File server local thay cho R2 (Range, giới hạn tốc độ)
│  ├─ sample-games/               Sinh build giả bố cục Unity + exe giả nhận token
│  └─ branding/                   Dựng logo và icon
├─ supabase/                      Migrations SQL, seed, mẫu email (đang không dùng)
└─ docs/                          ARCHITECTURE.md, PUBLISHING.md, AUTH.md, CMS.md
```

Nguyên tắc: **renderer không bao giờ đụng trực tiếp vào file hay mạng**. Mọi việc nặng
(tải, ghi đĩa, hash, chạy game) nằm ở main process; renderer chỉ gọi `window.launcher.*`
và nhận sự kiện tiến trình qua IPC. Tên kênh và kiểu dữ liệu nằm ở `packages/shared`
để main, preload, renderer và CLI publisher luôn khớp nhau.

## Bố cục kho chứa (R2 hoặc dev-cdn)

```
games/<gameId>/latest.json                 → { version, manifestKey }
games/<gameId>/<version>/manifest.json     → danh sách file + sha256 + size
files/<2 ký tự đầu của hash>/<sha256>      → nội dung file, đặt tên theo hash
launcher/latest.yml, launcher/*.exe        → kênh tự cập nhật launcher
```

File được lưu **theo hash** nên phiên bản mới chỉ upload những file thực sự thay đổi, và
launcher chỉ tải những file có hash khác bản đang cài. Với game Unity dưới 2 GB, đơn vị
patch là cả file (chưa cần chia nhỏ chunk); nếu sau này có file `.assets`/`.resS` rất lớn
thay đổi thường xuyên thì mới thêm chunk vào manifest (`schemaVersion: 2`).

## Luồng cài / cập nhật game (`patcher.ts`)

Launcher đọc lại danh mục và kho khi khởi động, rồi tối đa 1 giờ một lần khi cửa sổ đang mở
(6 giờ một lần khi nằm dưới khay; mở lại cửa sổ sau khi quá hạn thì kiểm tra ngay). Bản trên kho khác bản đã cài → nút đổi thành **CẬP NHẬT**, và nút
**CHƠI** bị chặn cho tới khi cập nhật xong.

1. **Kiểm tra** — với từng file trong manifest mới: sai kích thước → cần tải. Đúng kích thước và
   manifest đang cài ghi cùng hash → bỏ qua (không hash lại, nên cập nhật rất nhanh). Còn lại → hash để chắc.
   "Kiểm tra & sửa file" thì hash lại **mọi** file.
2. **Tải** — 4 luồng song song vào `<game>/.oro/staging/<sha256>.part`. Có sẵn `.part` thì tải tiếp
   bằng HTTP Range. Mỗi file kiểm sha256, sai thì xoá và tải lại; lỗi mạng thử lại 3 lần (1s, 2s, 4s).
   Kiểm tra dung lượng trống trước khi tải.
3. **Cài** — chỉ lúc này mới đụng vào file game: chuyển file từ staging vào chỗ, xoá file có ở bản
   cũ nhưng không còn ở bản mới (file người chơi tự tạo, như save/log, được giữ nguyên), ghi
   `.oro/manifest.json` rồi `installs.json`.

Tạm dừng / thoát launcher / mất mạng ở bước 1–2 không làm hỏng bản đang cài; lần sau tải tiếp.
Huỷ một lượt cài mới sẽ xoá sạch thư mục. Mọi đường dẫn trong manifest đi qua `safeJoin`, nên
manifest độc hại không thể ghi ra ngoài thư mục game.

## Mở game Unity

Launcher chạy `<thư mục cài>/<executable>` với tham số `--oro-token=<token>`.
Trong Unity đọc bằng `System.Environment.GetCommandLineArgs()`.
Lưu ý: tham số dòng lệnh có thể bị process khác trên máy nhìn thấy, nên token nên là
**token ngắn hạn, dùng một lần**; game đổi nó lấy phiên đăng nhập thật qua backend.
