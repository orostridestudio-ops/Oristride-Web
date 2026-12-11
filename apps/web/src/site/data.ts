/**
 * Dữ liệu website: catalog/games.json + catalog/news.json mà CMS sinh ra trên CDN.
 * Trình duyệt đọc thẳng từ cdn.orostride.com (bucket R2 phải bật CORS cho orostride.com, xem docs/CMS.md).
 * Khi chạy `npm run web`, Vite chuyển /cdn/* tới CDN (hoặc ORO_WEB_DATA_URL) nên không cần CORS. Chỉ có game đã phát hành
 * và tin đã tới giờ đăng — game ẩn, nháp và tin hẹn giờ không bao giờ có trong file.
 * Giữ tên trường như bảng cũ (snake_case) để các trang không phải đổi.
 */
import type { CatalogFile, PublicGame, PublicNews } from '../../../../packages/shared/src/content'

/** Gốc CDN: thật khi build, /cdn (proxy của Vite) khi chạy dev. */
export const CDN_URL = import.meta.env.DEV ? '/cdn' : 'https://cdn.orostride.com'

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
  /** Link ngoài để chơi / tải game, hoặc null. */
  link_url: string | null
  link_label: string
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
  requirements: g.requirements ?? '',
  link_url: g.linkUrl ?? null,
  link_label: g.linkLabel ?? ''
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
    p = fetch(`${CDN_URL}/catalog/${name}.json`, { cache: 'no-cache' }).then(async (res) => {
      // Chưa có file (CMS chưa lưu gì) = danh sách rỗng.
      if (res.status === 404) return []
      if (!res.ok) throw new Error(`Could not load data (${res.status})`)
      const items = ((await res.json()) as CatalogFile<unknown>).items ?? []
      try {
        localStorage.setItem(`oro:${name}`, JSON.stringify(items))
      } catch {
        /* trình duyệt chặn lưu (chế độ riêng tư…) */
      }
      return items
    })
    p.catch(() => cache.delete(name))
    cache.set(name, p)
  }
  return p as Promise<T[]>
}

/**
 * Danh sách game lần mở trước (lưu trên máy người xem). Trang chủ dùng để dựng hero ngay lập tức
 * thay vì hiện hero mặc định rồi mới đổi sang ảnh game; bản mới vẫn tải ngầm bằng listGames().
 */
export function cachedGames(): Game[] | null {
  try {
    const raw = localStorage.getItem('oro:games')
    return raw ? (JSON.parse(raw) as PublicGame[]).map(toGame) : null
  } catch {
    return null
  }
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

// ---------- Định dạng ----------

export function releaseLabel(g: Game): string | null {
  if (!g.release_date) return null
  const d = new Date(g.release_date + 'T00:00:00')
  return d > new Date() ? `Coming ${formatDate(d)}` : `Released ${formatDate(d)}`
}

export function formatDate(d: Date | string): string {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
