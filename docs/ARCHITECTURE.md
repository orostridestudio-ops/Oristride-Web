# Kiến trúc

| Hạng mục | Lựa chọn |
|---|---|
| Website | Web tĩnh nhiều trang (Vite + TypeScript), host trên Cloudflare (Workers static assets, không có code Worker) |
| CMS | React 19 + Tailwind 4, chạy trên một Cloudflare Worker (giao diện + API) |
| Dữ liệu game, tin tức | File JSON trên R2: CMS lưu ở bucket riêng `orostride-cms`, sinh `catalog/*.json` công khai |
| Ảnh | R2 `orostride-games` → `cdn.orostride.com/media/…` |
| Đăng nhập | Khách xem web: không cần. CMS: Cloudflare Access — xem [CMS.md](CMS.md) |

## Luồng dữ liệu

```
CMS (admin.orostride.com)
  └─ Save ─→ Worker CMS ─→ orostride-cms/games/<id>.json, news/<uuid>.json   (riêng tư, cả nháp)
                       └─→ orostride-games/catalog/games.json, news.json     (công khai, chỉ thứ đã đăng)

orostride.com (file tĩnh)
  └─ trình duyệt fetch https://cdn.orostride.com/catalog/*.json  (CORS cho orostride.com)
```

Website không có server riêng: mọi trang render trên trình duyệt từ hai file JSON. Vì vậy CMS lưu là
web thấy trong khoảng 1 phút (Cloudflare cache catalog 60 giây), không cần build lại. Kiểu dữ liệu nằm ở `packages/shared/src/content.ts`, dùng chung cho
Worker CMS, giao diện CMS và website.

## Bố cục bucket công khai `orostride-games`

```
catalog/games.json, catalog/news.json   → danh sách game / tin tức (CMS sinh ra)
media/…                                 → ảnh (CMS upload, tên ngẫu nhiên, cache vĩnh viễn)
```

Dữ liệu của launcher cũ (`games/`, `files/`, `launcher/`) không còn được dùng; có thể xoá trên dashboard R2.

## Cấu trúc thư mục

```
E:\Launcher
├─ apps/web/            orostride.com
│  ├─ *.html, */index.html   mỗi trang một file; partials/ chèn header, footer (kèm khối Join the climb), dãy núi (ridges)
│  ├─ src/pages/             script từng trang; src/site/ dữ liệu, thẻ game/tin, header, menu mobile, hiệu ứng cuộn
│  └─ public/                ảnh brand, 404.html, _redirects
├─ apps/admin/          CMS: src/ (React), worker/ (API trên Cloudflare)
├─ packages/shared/     Kiểu dữ liệu game / tin tức, sinh catalog
├─ tools/branding/      Dựng logo và icon
└─ docs/
```
