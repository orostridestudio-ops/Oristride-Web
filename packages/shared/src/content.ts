/**
 * Nội dung của studio (game, tin tức) — thay cho các bảng Supabase cũ. File này không import gì
 * (Worker CMS, script Node và trình duyệt đều dùng được).
 *
 * - Bản đầy đủ (cả nháp, game ẩn, tin hẹn giờ) nằm ở bucket RIÊNG TƯ `orostride-cms`:
 *   games/<id>.json (GameRecord), news/<uuid>.json (NewsRecord). Chỉ Worker CMS đọc/ghi.
 * - Bản công khai do Worker sinh lại mỗi lần lưu: cdn.orostride.com/catalog/games.json và news.json
 *   — chỉ game đã phát hành và tin đã tới giờ đăng. Website (orostride.com) chỉ đọc hai file này.
 */

export const GAME_ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/

/** Một game trong CMS. Giữ tên trường như bảng `games` cũ để CMS và script chuyển dữ liệu dùng thẳng. */
export interface GameRecord {
  id: string
  title: string
  tagline: string
  description: string
  developer: string
  accent: string
  cover_url: string | null
  banner_url: string | null
  /** Icon vuông cho chỗ hiển thị nhỏ. */
  icon_url: string | null
  tags: string[]
  featured: boolean
  sort_order: number
  /** false = ẩn khỏi website. */
  published: boolean
  screenshots: string[]
  /** yyyy-mm-dd hoặc null (chưa công bố). */
  release_date: string | null
  requirements: string
  /** Link ngoài để chơi / tải game (itch.io, Steam…), hoặc null. */
  link_url?: string | null
  /** Chữ trên nút, ví dụ "Play on itch.io". Trống = "Get the game". */
  link_label?: string
  updated_at: string
}

/** Một bài tin tức trong CMS. */
export interface NewsRecord {
  /** UUID — website dùng trong đường dẫn /news/<uuid>. */
  id: string
  game_id: string | null
  title: string
  summary: string
  body_html: string
  image_url: string | null
  url: string | null
  /** false = nháp. */
  published: boolean
  /** ISO. Ở tương lai = hẹn giờ: chỉ hiện khi tới giờ. */
  published_at: string
  updated_at: string
}

/** Game trong catalog/games.json. */
export interface PublicGame {
  id: string
  title: string
  tagline: string
  description: string
  developer: string
  accent: string
  coverUrl?: string
  bannerUrl?: string
  iconUrl?: string
  tags: string[]
  featured: boolean
  screenshots: string[]
  releaseDate?: string
  requirements: string
  linkUrl?: string
  linkLabel?: string
}

/** Tin trong catalog/news.json. */
export interface PublicNews {
  id: string
  gameId?: string
  title: string
  summary: string
  /** HTML từ CMS — nơi hiển thị phải lọc (DOMPurify) trước khi chèn vào trang. */
  bodyHtml?: string
  publishedAt: string
  imageUrl?: string
  url?: string
}

export interface CatalogFile<T> {
  generatedAt: string
  items: T[]
}

export const CATALOG_GAMES_KEY = 'catalog/games.json'
export const CATALOG_NEWS_KEY = 'catalog/news.json'
/** Số tin mới nhất đưa vào news.json. */
export const CATALOG_NEWS_LIMIT = 50

const opt = (v: string | null | undefined): string | undefined => v || undefined

export function toPublicGame(r: GameRecord): PublicGame {
  return {
    id: r.id,
    title: r.title,
    tagline: r.tagline,
    description: r.description,
    developer: r.developer,
    accent: r.accent,
    coverUrl: opt(r.cover_url),
    bannerUrl: opt(r.banner_url),
    iconUrl: opt(r.icon_url),
    tags: r.tags ?? [],
    featured: r.featured,
    screenshots: r.screenshots ?? [],
    releaseDate: opt(r.release_date),
    requirements: r.requirements ?? '',
    linkUrl: opt(r.link_url),
    linkLabel: opt(r.link_label)
  }
}

export function toPublicNews(r: NewsRecord): PublicNews {
  return {
    id: r.id,
    gameId: opt(r.game_id),
    title: r.title,
    summary: r.summary,
    bodyHtml: opt(r.body_html),
    publishedAt: r.published_at,
    imageUrl: opt(r.image_url),
    url: opt(r.url)
  }
}

/**
 * Từ toàn bộ nội dung CMS → hai file công khai.
 * nextScheduled: thời điểm tin hẹn giờ gần nhất (để cron biết khi nào cần sinh lại), hoặc null.
 */
export function buildCatalog(
  games: GameRecord[],
  news: NewsRecord[],
  now = new Date()
): { games: PublicGame[]; news: PublicNews[]; nextScheduled: string | null } {
  const shownGames = games
    .filter((g) => g.published)
    .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title))
  const visibleIds = new Set(shownGames.map((g) => g.id))
  const t = now.getTime()
  const live = news
    .filter((n) => n.published && Date.parse(n.published_at) <= t)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
    .slice(0, CATALOG_NEWS_LIMIT)
    // Tin của game đang ẩn vẫn hiện, nhưng không gắn với game (website không có trang game đó).
    .map((n) => ({ ...n, game_id: n.game_id && visibleIds.has(n.game_id) ? n.game_id : null }))
  const upcoming = news
    .filter((n) => n.published && Date.parse(n.published_at) > t)
    .map((n) => n.published_at)
    .sort()
  return { games: shownGames.map(toPublicGame), news: live.map(toPublicNews), nextScheduled: upcoming[0] ?? null }
}

/** Trạng thái hiển thị của một tin trong CMS. */
export function newsStatus(n: Pick<NewsRecord, 'published' | 'published_at'>, now = Date.now()): 'draft' | 'scheduled' | 'published' {
  if (!n.published) return 'draft'
  return Date.parse(n.published_at) > now ? 'scheduled' : 'published'
}
