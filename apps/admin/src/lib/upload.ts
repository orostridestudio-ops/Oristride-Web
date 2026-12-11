import { api } from './api'

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
/** Cạnh dài nhất sau khi nén: đủ nét cho màn hình 2K, ảnh lớn hơn được thu nhỏ. */
const MAX_SIDE = 2560
const WEBP_QUALITY = 0.9

/**
 * Upload ảnh lên CDN (R2 → cdn.orostride.com) và trả về link xem ảnh.
 * - Tự chuyển sang WebP, ưu tiên lossless để pixel art giữ nét (xem optimize); nếu không nhẹ hơn thì giữ file gốc.
 * - GIF giữ nguyên (nén sẽ mất ảnh động).
 * - Tên file ngẫu nhiên nên không bao giờ ghi đè ảnh cũ (link cũ trong bài viết vẫn sống).
 */
export async function uploadImage(file: Blob, folder: string): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error('Only PNG, JPG, WEBP or GIF images are allowed.')
  const body = await optimize(file)
  if (body.size > MAX_BYTES) throw new Error('Image is larger than 10 MB even after compressing. Use a smaller image.')
  const res = await api<{ url: string }>(`media?folder=${encodeURIComponent(folder)}`, {
    method: 'PUT',
    headers: { 'content-type': body.type },
    body
  })
  return res.url
}

/** Ảnh không nén mất dữ liệu (lossless) dưới mức này thì giữ nguyên chất lượng — đủ cho pixel art, banner, screenshot game. */
const LOSSLESS_MAX_BYTES = 1.5 * 1024 * 1024

/**
 * PNG/JPG/WEBP → WebP (thu nhỏ nếu quá lớn).
 * - Ưu tiên WebP lossless (giữ từng pixel, không loang màu): pixel art của studio luôn nét.
 * - Ảnh chụp / ảnh nhiều chi tiết mà lossless quá nặng thì mới nén thường (quality 0.9).
 * - Không bao giờ trả về file nặng hơn file gốc khi không phải thu nhỏ.
 */
export async function optimize(file: Blob): Promise<Blob> {
  if (file.type === 'image/gif') return file
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
    const w = Math.round(bmp.width * scale)
    const h = Math.round(bmp.height * scale)
    const canvas = new OffscreenCanvas(w, h)
    const ctx = canvas.getContext('2d')!
    // Thu nhỏ mượt cho ảnh chụp; không thu nhỏ thì vẽ 1:1 (giữ nét pixel art).
    ctx.imageSmoothingEnabled = scale < 1
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, 0, 0, w, h)
    bmp.close()
    // quality 1 = WebP lossless trên Chrome / Edge.
    const lossless = await canvas.convertToBlob({ type: 'image/webp', quality: 1 })
    if (lossless.type === 'image/webp' && lossless.size <= LOSSLESS_MAX_BYTES) {
      return lossless.size < file.size || scale < 1 ? lossless : file
    }
    // Ảnh gốc là PNG nhỏ gọn (pixel art) thì giữ PNG thay vì nén mất nét.
    if (file.type === 'image/png' && scale === 1 && file.size <= LOSSLESS_MAX_BYTES) return file
    const lossy = await canvas.convertToBlob({ type: 'image/webp', quality: WEBP_QUALITY })
    // Trình duyệt không hỗ trợ xuất WebP sẽ trả về PNG: khi đó cũng chỉ dùng nếu nhẹ hơn.
    return lossy.size < file.size || scale < 1 ? lossy : file
  } catch {
    return file
  }
}
