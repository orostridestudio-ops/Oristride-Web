import { api } from './releases'
import { collectUsage } from './mediaLibrary'

/**
 * Dọn kho trên CDN (R2): ảnh không còn game hay tin nào dùng (đã thay / gỡ trên CMS) và file game không còn
 * phiên bản nào dùng. Ảnh "đang dùng" = mọi link trong game (cover, banner, icon, screenshot) và tin tức
 * (ảnh bìa + ảnh chèn trong bài). Xoá ngay, kể cả ảnh vừa upload mà chưa bấm Save (CMS nhắc trước khi xoá).
 */

export interface CleanupPlan {
  used: string[]
  cdn: { unused: number; freedBytes: number; inUse: number }
  /** File game trên CDN không còn phiên bản nào dùng (của các bản đã xoá). Xoá ngay, không chờ. */
  files: { deletedFiles: number; freedBytes: number; keptRecent: number }
}

export async function planCleanup(): Promise<CleanupPlan> {
  const used = [...(await collectUsage()).keys()]
  const [cdn, files] = await Promise.all([
    api<CleanupPlan['cdn']>('media/cleanup', { method: 'POST', body: JSON.stringify({ used, dryRun: true }) }),
    api<CleanupPlan['files']>('storage/cleanup', { method: 'POST', body: JSON.stringify({ dryRun: true }) })
  ])
  return { used, cdn, files }
}

export async function runCleanup(): Promise<{ deleted: number; freedBytes: number }> {
  // Đọc lại danh sách đang dùng ngay lúc xoá (có thể vừa có người sửa game trong lúc xem kết quả quét).
  const used = [...(await collectUsage()).keys()]
  const cdn = await api<{ deleted: number; freedBytes: number }>('media/cleanup', {
    method: 'POST',
    body: JSON.stringify({ used, dryRun: false })
  })
  const files = await api<CleanupPlan['files']>('storage/cleanup', { method: 'POST', body: JSON.stringify({ dryRun: false }) })
  return { deleted: cdn.deleted + files.deletedFiles, freedBytes: cdn.freedBytes + files.freedBytes }
}
