# Orostride Launcher

Launcher cài trên máy để phát hành game của Orostride Studio.

- Kiến trúc và cấu trúc thư mục: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Phát hành game (publisher, dev-cdn, R2): [docs/PUBLISHING.md](docs/PUBLISHING.md)
- Đăng nhập (Supabase, Google): [docs/AUTH.md](docs/AUTH.md)
- CMS: viết tin tức, sửa thông tin game, đăng bản build — https://admin.orostride.com ([docs/CMS.md](docs/CMS.md))

## Chạy

```bash
npm install
npm run dev            # chạy launcher, tự reload khi sửa code
npm run typecheck      # kiểm tra kiểu TypeScript (launcher + tools)
npm run dist           # tạo file cài vào <ORO_WORK_DIR>/builds/launcher (xem dưới)
```

## Thư mục làm việc (ngoài dự án)

Dữ liệu dev và file build không nằm trong thư mục dự án. Tạo file `.env` ở gốc repo (không commit):

```
ORO_WORK_DIR=D:\Oro\dev
```

- `<ORO_WORK_DIR>/cdn`: kho của dev-cdn (game đã phát hành, bản cập nhật launcher)
- `<ORO_WORK_DIR>/samples`: build game mẫu
- `<ORO_WORK_DIR>/builds/launcher`: file cài launcher

Không đặt `ORO_WORK_DIR` thì dùng các thư mục trong repo (đã nằm trong .gitignore).

## Kho game khi phát triển

```bash
npm run samples -- --clean --publish first   # tạo 2 game mẫu + phát hành bản đầu
npm run cdn                                  # server file ở http://localhost:8080
npm run publish-game -- --help               # hướng dẫn phát hành bản build thật
npm run r2:check                             # kiểm tra cấu hình Cloudflare R2 (docs/PUBLISHING.md)
```

Đăng nhập dùng Supabase thật (email hoặc Google) — xem docs/AUTH.md.
