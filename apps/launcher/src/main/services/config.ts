/**
 * Địa chỉ kho game. Lúc phát triển là dev-cdn trên máy (npm run cdn).
 * Khi lên R2: đặt ORO_CDN_URL hoặc đổi giá trị mặc định này sang domain CDN thật.
 */
export const CDN_URL = (process.env.ORO_CDN_URL ?? 'http://localhost:8080').replace(/\/+$/, '')

/** Số file tải song song. */
export const DOWNLOAD_CONCURRENCY = 4

/** Số lần thử lại mỗi file khi lỗi mạng / file tải về bị hỏng. */
export const DOWNLOAD_RETRIES = 3
