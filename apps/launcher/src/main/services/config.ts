/**
 * Địa chỉ kho game (Cloudflare R2, hoặc dev-cdn http://localhost:8080 khi phát triển).
 * Gắn vào lúc build từ ORO_CDN_URL trong .env ở gốc repo; biến môi trường ORO_CDN_URL lúc chạy vẫn ghi đè được.
 */
export const CDN_URL = (process.env.ORO_CDN_URL || __ORO_CDN_URL__).replace(/\/+$/, '')

/** Số file tải song song. */
export const DOWNLOAD_CONCURRENCY = 4

/** Số lần thử lại mỗi file khi lỗi mạng / file tải về bị hỏng. */
export const DOWNLOAD_RETRIES = 3
