import { api } from './releases'
import { supabase, type GameRow, type NewsRow } from './supabase'

/**
 * Dọn ảnh không còn dùng (đã thay / gỡ trên CMS): trên CDN (R2, media/…) và ảnh cũ còn sót trong Supabase Storage.
 * Ảnh "đang dùng" = mọi link trong game (cover, banner, icon, screenshot) và tin tức (ảnh bìa + ảnh chèn trong bài).
 * Xoá ngay mọi ảnh không còn dùng, kể cả ảnh vừa upload mà chưa bấm Save (CMS nhắc trước khi xoá).
 */

const URL_RE = /https?:\/\/[^\s"'<>)]+/g

export interface CleanupPlan {
  used: string[]
  cdn: { unused: number; freedBytes: number; inUse: number }
  /** File game trên CDN không còn phiên bản nào dùng (của các bản đã xoá). Xoá ngay, không chờ. */
  files: { deletedFiles: number; freedBytes: number; keptRecent: number }
  /** Đường dẫn trong bucket `media` của Supabase không còn dùng. */
  supabasePaths: string[]
}

async function collectUsed(): Promise<string[]> {
  const [g, n] = await Promise.all([supabase.from('games').select('*'), supabase.from('news').select('image_url, body_html')])
  // Đọc thiếu dữ liệu thì dừng hẳn: danh sách "đang dùng" thiếu sẽ làm xoá nhầm ảnh.
  if (g.error) throw new Error(`Could not read games: ${g.error.message}`)
  if (n.error) throw new Error(`Could not read news: ${n.error.message}`)
  const used = new Set<string>()
  for (const x of (g.data ?? []) as GameRow[]) {
    for (const u of [x.cover_url, x.banner_url, x.icon_url, ...(x.screenshots ?? [])]) if (u) used.add(u)
  }
  for (const x of (n.data ?? []) as Pick<NewsRow, 'image_url' | 'body_html'>[]) {
    if (x.image_url) used.add(x.image_url)
    for (const u of x.body_html?.match(URL_RE) ?? []) used.add(u.replace(/&amp;/g, '&'))
  }
  return [...used]
}

/** Mọi file trong bucket `media` (duyệt từng thư mục). */
async function listSupabaseMedia(prefix = ''): Promise<string[]> {
  const out: string[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from('media').list(prefix, { limit: 1000, offset })
    if (error) throw new Error(`Could not list old images on Supabase: ${error.message}`)
    for (const e of data ?? []) {
      const path = prefix ? `${prefix}/${e.name}` : e.name
      if (e.id === null) out.push(...(await listSupabaseMedia(path))) // thư mục
      else out.push(path)
    }
    if ((data?.length ?? 0) < 1000) return out
  }
}

export async function planCleanup(): Promise<CleanupPlan> {
  const used = await collectUsed()
  const [cdn, files] = await Promise.all([
    api<CleanupPlan['cdn']>('media/cleanup', { method: 'POST', body: JSON.stringify({ used, dryRun: true }) }),
    api<CleanupPlan['files']>('storage/cleanup', { method: 'POST', body: JSON.stringify({ dryRun: true }) })
  ])
  const marker = '/storage/v1/object/public/media/'
  const usedPaths = new Set(
    used.filter((u) => u.includes(marker)).map((u) => decodeURIComponent(u.slice(u.indexOf(marker) + marker.length).split('?')[0]!))
  )
  const supabasePaths = (await listSupabaseMedia()).filter((p) => !usedPaths.has(p) && !p.endsWith('.emptyFolderPlaceholder'))
  return { used, cdn, files, supabasePaths }
}

export async function runCleanup(plan: CleanupPlan): Promise<{ deleted: number; freedBytes: number }> {
  // Đọc lại danh sách đang dùng ngay lúc xoá (có thể vừa có người sửa game trong lúc xem kết quả quét).
  const fresh = await planCleanup()
  const cdn = await api<{ deleted: number; freedBytes: number }>('media/cleanup', {
    method: 'POST',
    body: JSON.stringify({ used: fresh.used, dryRun: false })
  })
  const files = await api<CleanupPlan['files']>('storage/cleanup', { method: 'POST', body: JSON.stringify({ dryRun: false }) })
  let deleted = cdn.deleted + files.deletedFiles
  const paths = plan.supabasePaths.filter((p) => fresh.supabasePaths.includes(p))
  for (let i = 0; i < paths.length; i += 100) {
    const { data, error } = await supabase.storage.from('media').remove(paths.slice(i, i + 100))
    if (error) throw new Error(`Removed ${deleted} images, then Supabase failed: ${error.message}`)
    deleted += data?.length ?? 0
  }
  return { deleted, freedBytes: cdn.freedBytes + files.freedBytes }
}
