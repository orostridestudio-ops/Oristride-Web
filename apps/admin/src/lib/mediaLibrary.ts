import { api } from './releases'
import { supabase, type GameRow, type NewsRow } from './supabase'

/**
 * Thư viện ảnh của CMS: mọi ảnh đã upload lên CDN (media/…) và nơi đang dùng từng ảnh.
 * "Đang dùng" = link trong game (cover, banner, icon, screenshot) và tin tức (ảnh bìa + ảnh chèn trong bài).
 * Clean up storage dùng chung danh sách này để biết ảnh nào được giữ.
 */

const URL_RE = /https?:\/\/[^\s"'<>)]+/g

export interface LibraryImage {
  url: string
  key: string
  size: number
  uploaded: string
}

/** link ảnh → nơi dùng, ví dụ "Sky Raiders · cover", "News: Patch 1.2" */
export type UsageMap = Map<string, string[]>

export async function collectUsage(): Promise<UsageMap> {
  const [g, n] = await Promise.all([supabase.from('games').select('*'), supabase.from('news').select('title, image_url, body_html')])
  // Đọc thiếu dữ liệu thì dừng hẳn: danh sách "đang dùng" thiếu sẽ làm Clean up storage xoá nhầm ảnh.
  if (g.error) throw new Error(`Could not read games: ${g.error.message}`)
  if (n.error) throw new Error(`Could not read news: ${n.error.message}`)
  const usage: UsageMap = new Map()
  const add = (url: string | null | undefined, where: string): void => {
    if (!url) return
    const list = usage.get(url) ?? []
    if (!list.includes(where)) list.push(where)
    usage.set(url, list)
  }
  for (const x of (g.data ?? []) as GameRow[]) {
    const name = x.title || x.id
    add(x.cover_url, `${name} · cover`)
    add(x.banner_url, `${name} · banner`)
    add(x.icon_url, `${name} · icon`)
    for (const u of x.screenshots ?? []) add(u, `${name} · screenshot`)
  }
  for (const x of (n.data ?? []) as Pick<NewsRow, 'title' | 'image_url' | 'body_html'>[]) {
    const name = `News: ${x.title || 'untitled'}`
    add(x.image_url, `${name} · cover`)
    for (const u of x.body_html?.match(URL_RE) ?? []) add(u.replace(/&amp;/g, '&'), `${name} · in article`)
  }
  return usage
}

export async function listLibrary(): Promise<{ images: LibraryImage[]; usage: UsageMap }> {
  const [{ items }, usage] = await Promise.all([api<{ items: LibraryImage[] }>('media'), collectUsage()])
  return { images: items, usage }
}
