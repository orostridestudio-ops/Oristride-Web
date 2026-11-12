/**
 * Dữ liệu website: catalog/games.json + catalog/news.json mà CMS sinh ra trên CDN (cùng dữ liệu launcher đọc).
 * Worker phục vụ lại hai file ở /data/*.json (cùng tên miền, không cần CORS). Chỉ có game đã phát hành
 * và tin đã tới giờ đăng — game ẩn, nháp và tin hẹn giờ không bao giờ có trong file.
 * Giữ tên trường như bảng cũ (snake_case) để các trang không phải đổi.
 */
import type { CatalogFile, PublicGame, PublicNews } from '../../../../packages/shared/src/content'

export interface Game {
  id: string
  title: string
  tagline: string
  description: string
  developer: string
  accent: string
  cover_url: string | null
  banner_url: string | null
  tags: string[]
  featured: boolean
  screenshots: string[]
  release_date: string | null
  requirements: string
}

export interface News {
  id: string
  game_id: string | null
  title: string
  summary: string
  body_html: string
  image_url: string | null
  url: string | null
  published_at: string
}

const toGame = (g: PublicGame): Game => ({
  id: g.id,
  title: g.title,
  tagline: g.tagline,
  description: g.description,
  developer: g.developer,
  accent: g.accent,
  cover_url: g.coverUrl ?? null,
  banner_url: g.bannerUrl ?? null,
  tags: g.tags ?? [],
  featured: g.featured,
  screenshots: g.screenshots ?? [],
  release_date: g.releaseDate ?? null,
  requirements: g.requirements ?? ''
})

const toNews = (n: PublicNews): News => ({
  id: n.id,
  game_id: n.gameId ?? null,
  title: n.title,
  summary: n.summary,
  body_html: n.bodyHtml ?? '',
  image_url: n.imageUrl ?? null,
  url: n.url ?? null,
  published_at: n.publishedAt
})

const cache = new Map<string, Promise<unknown[]>>()

/** Mỗi file chỉ tải một lần cho mỗi lần mở trang. */
function load<T>(name: 'games' | 'news'): Promise<T[]> {
  let p = cache.get(name)
  if (!p) {
    p = fetch(`/data/${name}.json`).then(async (res) => {
      if (!res.ok) throw new Error(`Could not load data (${res.status})`)
      return ((await res.json()) as CatalogFile<unknown>).items ?? []
    })
    p.catch(() => cache.delete(name))
    cache.set(name, p)
  }
  return p as Promise<T[]>
}

export const listGames = async (): Promise<Game[]> => (await load<PublicGame>('games')).map(toGame)

export async function getGame(id: string): Promise<Game | null> {
  return (await listGames()).find((g) => g.id === id) ?? null
}

export async function listNews(opts: { limit?: number; gameId?: string } = {}): Promise<News[]> {
  const all = (await load<PublicNews>('news')).map(toNews)
  return all.filter((n) => !opts.gameId || n.game_id === opts.gameId).slice(0, opts.limit ?? 60)
}

export async function getNews(id: string): Promise<News | null> {
  return (await listNews({ limit: Infinity })).find((n) => n.id === id) ?? null
}

// ---------- Launcher ----------

export interface LauncherInfo {
  version: string
  url: string
  size: number
}

/** Phiên bản và dung lượng bản cài launcher (Worker đọc từ CDN). */
export async function launcherInfo(): Promise<LauncherInfo | null> {
  try {
    const res = await fetch('/api/launcher')
    return res.ok ? ((await res.json()) as LauncherInfo) : null
  } catch {
    return null
  }
}

// ---------- Định dạng ----------

export function releaseLabel(g: Game): string | null {
  if (!g.release_date) return null
  const d = new Date(g.release_date + 'T00:00:00')
  return d > new Date() ? `Coming ${formatDate(d)}` : `Released ${formatDate(d)}`
}

export function formatDate(d: Date | string): string {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatBytes(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`
  return `${Math.round(n / 1024 ** 2)} MB`
}
