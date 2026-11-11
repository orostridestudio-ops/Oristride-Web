/**
 * Dữ liệu website: cùng bảng `games` và `news` trên Supabase mà launcher và CMS dùng.
 * Đọc bằng REST với publishable key (công khai) — RLS chỉ cho thấy game đã phát hành và tin đã đăng,
 * nên game ẩn hoặc tin hẹn giờ trên CMS cũng không hiện ở đây.
 * Không dùng supabase-js để trang nhẹ hơn (trang web không cần đăng nhập).
 */

const SUPABASE_URL = 'https://zhqmkmntivuijgrzzdvi.supabase.co'
const SUPABASE_KEY = 'sb_publishable_735Bxp4u6x8jztMEwm4EQA__Wp4eeAP'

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
  is_free: boolean
  price_cents: number
  currency: string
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

async function rest<T>(path: string): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` }
  })
  if (!res.ok) throw new Error(`Could not load data (${res.status})`)
  return (await res.json()) as T
}

const GAME_FIELDS =
  'id,title,tagline,description,developer,accent,cover_url,banner_url,tags,featured,is_free,price_cents,currency,screenshots,release_date,requirements'
const NEWS_LIST_FIELDS = 'id,game_id,title,summary,image_url,url,published_at'

export const listGames = (): Promise<Game[]> => rest(`games?select=${GAME_FIELDS}&order=sort_order.asc,title.asc`)

export async function getGame(id: string): Promise<Game | null> {
  const rows = await rest<Game[]>(`games?select=${GAME_FIELDS}&id=eq.${encodeURIComponent(id)}&limit=1`)
  return rows[0] ?? null
}

export function listNews(opts: { limit?: number; gameId?: string } = {}): Promise<Omit<News, 'body_html'>[]> {
  let q = `news?select=${NEWS_LIST_FIELDS}&order=published_at.desc&limit=${opts.limit ?? 60}`
  if (opts.gameId) q += `&game_id=eq.${encodeURIComponent(opts.gameId)}`
  return rest(q)
}

export async function getNews(id: string): Promise<News | null> {
  const rows = await rest<News[]>(`news?select=${NEWS_LIST_FIELDS},body_html&id=eq.${encodeURIComponent(id)}&limit=1`)
  return rows[0] ?? null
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

export function priceLabel(g: Game): string {
  if (g.is_free) return 'Free'
  const zeroDecimal = ['VND', 'JPY', 'KRW'].includes(g.currency)
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: g.currency }).format(
    zeroDecimal ? g.price_cents : g.price_cents / 100
  )
}

export function formatDate(d: Date | string): string {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatBytes(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`
  return `${Math.round(n / 1024 ** 2)} MB`
}
