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

/** Nút dẫn ra cửa hàng / nơi chơi (Steam, itch.io…). Nút đầu tiên là nút chính. */
export interface GameLink {
  label: string
  url: string
}
export const MAX_GAME_LINKS = 3

/** Trạng thái game, hiện thành nhãn trên thẻ game. */
export const GAME_STATUSES = {
  'in-development': 'In development',
  'coming-soon': 'Coming soon',
  demo: 'Demo available',
  released: 'Released'
} as const
export type GameStatus = keyof typeof GAME_STATUSES

/** Nền tảng / tính năng chơi được. */
export const GAME_PLATFORMS = {
  windows: 'Windows',
  web: 'Web demo',
  macos: 'macOS',
  linux: 'Linux',
  controller: 'Controller support'
} as const
export type GamePlatform = keyof typeof GAME_PLATFORMS

/** Link trailer hợp lệ: YouTube (youtube.com/watch, youtu.be, /shorts, /embed) hoặc file video https (.mp4/.webm). */
export function youtubeId(url: string): string | null {
  const m = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i.exec(url.trim())
  return m ? m[1]! : null
}
export const isVideoFileUrl = (url: string): boolean => /^https:\/\/\S+\.(mp4|webm)(\?\S*)?$/i.test(url.trim())

/** Các nút cửa hàng của game: dùng links, hoặc chuyển từ ô link_url cũ (một nút) nếu chưa có links. */
export function gameLinks(r: Pick<GameRecord, 'links' | 'link_url' | 'link_label'>): GameLink[] {
  if (r.links?.length) return r.links
  return r.link_url ? [{ label: r.link_label || 'Get the game', url: r.link_url }] : []
}

/** Khung chơi trên trình duyệt: iframe nhúng từ itch.io (trang Edit game → Embed / "embed-upload"). */
export interface GameEmbed {
  url: string
  width: number
  height: number
}

const EMBED_HOST_RE = /^https:\/\/(?:itch\.io\/embed-upload\/\d+|(?:[\w-]+\.)?itch\.zone\/)/i

/**
 * Nhận mã nhúng itch (cả thẻ <iframe ...> dán từ itch) hoặc chỉ link https://itch.io/embed-upload/<số>.
 * Lấy kích thước trong thẻ nếu có, không thì 960×600. Trả null nếu không phải link nhúng itch.
 */
export function parseItchEmbed(input: string, fallback = { width: 960, height: 600 }): GameEmbed | null {
  const text = input.trim()
  if (!text) return null
  const attr = (name: string): string | undefined => new RegExp(`\\b${name}\\s*=\\s*["']?([^"'\\s>]+)`, 'i').exec(text)?.[1]
  const url = (text.startsWith('<') ? attr('src') : text)?.replace(/&amp;/g, '&')
  if (!url || !EMBED_HOST_RE.test(url) || /["'<>\s]/.test(url)) return null
  const size = (v: string | undefined, def: number): number => {
    const n = Number.parseInt(v ?? '', 10)
    return Number.isFinite(n) && n >= 200 && n <= 4000 ? n : def
  }
  return { url, width: size(attr('width'), fallback.width), height: size(attr('height'), fallback.height) }
}

/** Một game trong CMS. Giữ tên trường như bảng `games` cũ để CMS và script chuyển dữ liệu dùng thẳng. */
export interface GameRecord {
  id: string
  title: string
  tagline: string
  /** HTML có định dạng (đậm, danh sách, tiêu đề…) từ CMS; dữ liệu cũ có thể là chữ thường. Website lọc trước khi hiện. */
  description: string
  /** HTML có định dạng: phím điều khiển, cách chơi, mẹo, câu hỏi thường gặp. Hiện thành mục "How to play" trên trang game. */
  how_to_play?: string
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
  /** Nút cửa hàng (tối đa 3, nút đầu là nút chính). */
  links?: GameLink[]
  /** Kiểu cũ (một nút): chỉ còn để đọc dữ liệu cũ, CMS lưu lại sẽ chuyển sang links. */
  link_url?: string | null
  link_label?: string
  status?: GameStatus | null
  platforms?: GamePlatform[]
  /** YouTube hoặc file .mp4/.webm, hiện đầu thư viện ảnh. */
  trailer_url?: string | null
  /** Bản chơi trên web (iframe itch). null = game tải về, website hiện nút cửa hàng thay cho khung chơi. */
  embed?: GameEmbed | null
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
  howToPlay?: string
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
  links?: GameLink[]
  status?: GameStatus
  platforms?: GamePlatform[]
  trailerUrl?: string
  embed?: GameEmbed
  /** Kiểu cũ — website vẫn đọc nếu catalog được sinh từ trước. */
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
    howToPlay: opt(r.how_to_play),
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
    links: gameLinks(r),
    status: r.status ?? undefined,
    platforms: r.platforms ?? [],
    trailerUrl: opt(r.trailer_url),
    embed: r.embed ?? undefined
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
