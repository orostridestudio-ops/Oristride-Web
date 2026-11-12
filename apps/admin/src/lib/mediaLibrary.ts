import { api } from './releases'
import { listGames, listNews } from './content'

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
  // Đọc thiếu dữ liệu thì dừng hẳn (lỗi được ném ra): danh sách "đang dùng" thiếu sẽ làm Clean up storage xoá nhầm ảnh.
  const [games, news] = await Promise.all([listGames(), listNews()])
  const usage: UsageMap = new Map()
  const add = (url: string | null | undefined, where: string): void => {
    if (!url) return
    const list = usage.get(url) ?? []
    if (!list.includes(where)) list.push(where)
    usage.set(url, list)
  }
  for (const x of games) {
    const name = x.title || x.id
    add(x.cover_url, `${name} · cover`)
    add(x.banner_url, `${name} · banner`)
    add(x.icon_url, `${name} · icon`)
    for (const u of x.screenshots ?? []) add(u, `${name} · screenshot`)
  }
  for (const x of news) {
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
