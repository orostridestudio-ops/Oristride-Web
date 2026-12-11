import { api } from './api'
import { collectUsage } from './mediaLibrary'

/**
 * Dọn kho trên CDN (R2): ảnh không còn game hay tin nào dùng (đã thay / gỡ trên CMS). Ảnh "đang dùng" = mọi link trong game (cover, banner, icon, screenshot) và tin tức
 * (ảnh bìa + ảnh chèn trong bài). Xoá ngay, kể cả ảnh vừa upload mà chưa bấm Save (CMS nhắc trước khi xoá).
 */

export interface CleanupPlan {
  used: string[]
  cdn: { unused: number; freedBytes: number; inUse: number }
}

export async function planCleanup(): Promise<CleanupPlan> {
  const used = [...(await collectUsage()).keys()]
  const cdn = await api<CleanupPlan['cdn']>('media/cleanup', { method: 'POST', body: JSON.stringify({ used, dryRun: true }) })
  return { used, cdn }
}

export async function runCleanup(): Promise<{ deleted: number; freedBytes: number }> {
  // Đọc lại danh sách đang dùng ngay lúc xoá (có thể vừa có người sửa game trong lúc xem kết quả quét).
  const used = [...(await collectUsage()).keys()]
  const cdn = await api<{ deleted: number; freedBytes: number }>('media/cleanup', {
    method: 'POST',
    body: JSON.stringify({ used, dryRun: false })
  })
  return cdn
}
