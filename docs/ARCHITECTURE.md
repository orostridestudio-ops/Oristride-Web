# Kiến trúc Orostride Launcher

## Quyết định đã chốt

| Hạng mục | Lựa chọn |
|---|---|
| App | Electron 45 + React 19 + Tailwind 4, TypeScript, build bằng electron-vite |
| Đóng gói / tự cập nhật | electron-builder (NSIS .exe) + electron-updater |
| Kho file game | Cloudflare R2 (dev: file server chạy trên máy) |
| Backend | Supabase (tài khoản, game, phiên bản, tin tức) — MVP dùng dữ liệu giả |
| Engine game | Unity, mỗi game < 2 GB |
| Đăng nhập | MVP: giả (mọi email đều vào được), sau đó dùng Supabase Auth |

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
│     │     ├─ catalog.ts         Danh sách game/tin tức (giả → Supabase)
│     │     ├─ installs.ts        Trạng thái cài đặt từng game
│     │     ├─ updater.ts         Tự cập nhật launcher
│     │     ├─ downloader/        [sắp làm] tải song song, HTTP Range, tạm dừng/tiếp tục
│     │     ├─ patcher/           [sắp làm] so manifest, kiểm sha256, sửa file hỏng
│     │     └─ gameRunner.ts      [sắp làm] chạy .exe của game và truyền token
│     ├─ preload/                 Cầu nối an toàn: expose `window.launcher`
│     └─ renderer/                Giao diện React
│        └─ src/{components,pages,state,lib}
├─ packages/shared/               Kiểu dữ liệu dùng chung (catalog, manifest, IPC)
├─ tools/
│  ├─ publisher/                  CLI: thư mục build → manifest → upload (dev-cdn / R2), rollback
│  ├─ dev-cdn/                    File server local thay cho R2 (Range, giới hạn tốc độ)
│  └─ sample-games/               Sinh build giả bố cục Unity + exe giả nhận token
├─ sample-games/build/            (không commit) build mẫu được sinh ra
├─ .dev-cdn/                      (không commit) dữ liệu kho của dev-cdn
└─ docs/                          ARCHITECTURE.md, PUBLISHING.md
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

## Luồng cập nhật game (dự kiến)

1. Đọc `latest.json` → so với phiên bản đã cài.
2. Tải `manifest.json` mới, so từng file với manifest đã cài (và kiểm tra size/hash trên đĩa).
3. Tải các file thiếu/khác vào `<file>.part` bằng HTTP Range (tải tiếp được khi bị ngắt).
4. Kiểm sha256 → đổi tên `.part` thành file thật → xoá file không còn trong manifest.
5. Ghi manifest đã cài + `installs.json`.

## Mở game Unity

Launcher chạy `<thư mục cài>/<executable>` với tham số `--oro-token=<token>`.
Trong Unity đọc bằng `System.Environment.GetCommandLineArgs()`.
Lưu ý: tham số dòng lệnh có thể bị process khác trên máy nhìn thấy, nên token nên là
**token ngắn hạn, dùng một lần**; game đổi nó lấy phiên đăng nhập thật qua backend.
