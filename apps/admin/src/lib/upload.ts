import { api } from './releases'

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
/** Cạnh dài nhất sau khi nén: đủ nét cho màn hình 2K, ảnh lớn hơn được thu nhỏ. */
const MAX_SIDE = 2560
const WEBP_QUALITY = 0.9

/**
 * Upload ảnh lên CDN (R2 → cdn.orostride.com) và trả về link xem ảnh.
 * - Tự nén sang WebP (thường nhẹ hơn PNG 3–5 lần); nếu WebP không nhẹ hơn thì giữ file gốc.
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

/** PNG/JPG/WEBP → WebP (thu nhỏ nếu quá lớn). Trả về bản nhẹ hơn trong hai bản. */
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
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, 0, 0, w, h)
    bmp.close()
    const webp = await canvas.convertToBlob({ type: 'image/webp', quality: WEBP_QUALITY })
    // Trình duyệt không hỗ trợ xuất WebP sẽ trả về PNG: khi đó cũng chỉ dùng nếu nhẹ hơn.
    return webp.size < file.size || scale < 1 ? webp : file
  } catch {
    return file
  }
}
