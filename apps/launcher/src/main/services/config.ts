/**
 * Địa chỉ kho game. Lúc phát triển là dev-cdn trên máy (npm run cdn).
 * Khi lên R2: đặt ORO_CDN_URL hoặc đổi giá trị mặc định này sang domain CDN thật.
 */
export const CDN_URL = (process.env.ORO_CDN_URL ?? 'http://localhost:8080').replace(/\/+$/, '')

/**
 * Supabase (tài khoản người chơi). Publishable key là key công khai, được phép nằm trong app:
 * quyền đọc/ghi dữ liệu do Row Level Security trên database quyết định.
 * TUYỆT ĐỐI không đặt secret / service_role key ở đây.
 */
export const SUPABASE_URL = process.env.ORO_SUPABASE_URL ?? 'https://zhqmkmntivuijgrzzdvi.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY = process.env.ORO_SUPABASE_KEY ?? 'sb_publishable_735Bxp4u6x8jztMEwm4EQA__Wp4eeAP'

/**
 * Cổng cố định cho server tạm nhận kết quả đăng nhập Google từ trình duyệt.
 * Mỗi cổng phải có trong Supabase → Authentication → URL Configuration → Redirect URLs:
 *   http://127.0.0.1:<cổng>/auth/callback
 */
export const OAUTH_CALLBACK_PORTS = [47615, 47616, 47617]

/** Số file tải song song. */
export const DOWNLOAD_CONCURRENCY = 4

/** Số lần thử lại mỗi file khi lỗi mạng / file tải về bị hỏng. */
export const DOWNLOAD_RETRIES = 3
