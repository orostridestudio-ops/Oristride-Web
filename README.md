# Orostride Launcher

Launcher cài trên máy để phát hành game của Orostride Studio.

- Kiến trúc và cấu trúc thư mục: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Phát hành game (publisher, dev-cdn, R2): [docs/PUBLISHING.md](docs/PUBLISHING.md)
- Đăng nhập (Supabase, Google): [docs/AUTH.md](docs/AUTH.md)
- Viết tin tức, sửa thông tin game (CMS): [docs/CMS.md](docs/CMS.md) — `npm.cmd run admin`

## Chạy

```bash
npm install
npm run dev            # chạy launcher, tự reload khi sửa code
npm run typecheck      # kiểm tra kiểu TypeScript (launcher + tools)
npm run dist           # tạo file cài apps/launcher/dist/*.exe
```

## Kho game khi phát triển

```bash
npm run samples -- --clean --publish first   # tạo 2 game mẫu + phát hành bản đầu
npm run cdn                                  # server file ở http://localhost:8080
npm run publish-game -- --help               # hướng dẫn phát hành bản build thật
```

Đăng nhập dùng Supabase thật (email hoặc Google) — xem docs/AUTH.md.
