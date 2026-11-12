import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import type { GameInfo, NewsItem } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import type { GameManifest } from '@shared/manifest'
import { supabase } from './auth'
import { fetchLatest, fetchManifest } from './cdn'

/**
 * Danh mục game (Store), quyền sở hữu (Library) & tin tức.
 * - Mô tả game, giá, tin tức: bảng `games`, `news` trên Supabase (studio sửa trong CMS).
 * - Game người chơi sở hữu: bảng `entitlements` (RLS: mỗi người chỉ thấy của mình).
 * - Phiên bản mới nhất, dung lượng: kho file (latest.json + manifest do publish-game tạo).
 * - Bản sao lần đọc gần nhất lưu ở userData/catalog-cache.json để launcher vẫn chạy khi mất mạng.
 */

interface GameRow {
  id: string
  title: string
  tagline: string
  description: string
  developer: string
  accent: string
  cover_url: string | null
  banner_url: string | null
  icon_url?: string | null
  tags: string[]
  featured: boolean
  sort_order: number
  is_free?: boolean
  price_cents?: number
  currency?: string
  screenshots?: string[]
  release_date?: string | null
  requirements?: string
}

interface NewsRow {
  id: string
  game_id: string | null
  title: string
  summary: string
  body_html?: string
  image_url: string | null
  url: string | null
  published_at: string
}

interface CatalogCache {
  savedAt: string
  games: Omit<GameInfo, 'owned'>[]
  news: NewsItem[]
  /** Game sở hữu của người chơi đã đăng nhập lần cuối trên máy này. */
  owned?: { userId: string; gameIds: string[] }
}

const cacheFile = (): string => join(app.getPath('userData'), 'catalog-cache.json')

let games: Omit<GameInfo, 'owned'>[] = []
let news: NewsItem[] = []
let owned: { userId: string | null; ids: Set<string> } = { userId: null, ids: new Set() }
let loadedFromDisk = false
const latestManifests = new Map<string, GameManifest>()
let lastRefresh = 0
let refreshing: Promise<void> | null = null

function toGame(r: GameRow): Omit<GameInfo, 'owned'> {
  return {
    id: r.id,
    title: r.title,
    tagline: r.tagline,
    description: r.description,
    developer: r.developer,
    accent: r.accent,
    coverUrl: r.cover_url ?? undefined,
    bannerUrl: r.banner_url ?? undefined,
    iconUrl: r.icon_url ?? undefined,
    tags: r.tags ?? [],
    featured: r.featured,
    isFree: r.is_free ?? true,
    priceCents: r.price_cents ?? 0,
    currency: r.currency ?? 'USD',
    screenshots: r.screenshots ?? [],
    releaseDate: r.release_date ?? undefined,
    requirements: r.requirements ?? ''
  }
}

function toNews(r: NewsRow): NewsItem {
  return {
    id: r.id,
    gameId: r.game_id ?? undefined,
    title: r.title,
    summary: r.summary,
    bodyHtml: r.body_html || undefined,
    publishedAt: r.published_at,
    imageUrl: r.image_url ?? undefined,
    url: r.url ?? undefined
  }
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase().auth.getSession()
  return data.session?.user.id ?? null
}

async function loadDiskCache(): Promise<void> {
  if (loadedFromDisk) return
  loadedFromDisk = true
  try {
    const cache = JSON.parse(await readFile(cacheFile(), 'utf8')) as CatalogCache
    if (games.length === 0) games = (cache.games ?? []).map((g) => ({ ...g, isFree: g.isFree ?? true, priceCents: g.priceCents ?? 0, currency: g.currency ?? 'USD', screenshots: g.screenshots ?? [], requirements: g.requirements ?? '' }))
    if (news.length === 0) news = cache.news ?? []
    const uid = await currentUserId()
    if (cache.owned && uid && cache.owned.userId === uid) owned = { userId: uid, ids: new Set(cache.owned.gameIds) }
  } catch {
    // chưa có cache — lần chạy đầu
  }
}

async function saveDiskCache(): Promise<void> {
  const data: CatalogCache = {
    savedAt: new Date().toISOString(),
    games,
    news,
    owned: owned.userId ? { userId: owned.userId, gameIds: [...owned.ids] } : undefined
  }
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(cacheFile() + '.tmp', JSON.stringify(data))
  await rename(cacheFile() + '.tmp', cacheFile())
}

/** "Dấu" của danh mục lần đọc trước: số game/tin + lần sửa gần nhất. */
let lastStamp: string | null = null

/**
 * Hỏi Supabase rất nhẹ (2 dòng, vài trăm byte): danh mục có gì đổi không?
 * Đếm số dòng bắt được cả game bị ẩn/xoá và tin hẹn giờ vừa tới giờ đăng (không đổi updated_at).
 */
async function catalogStamp(): Promise<string | null> {
  const db = supabase()
  const [g, n] = await Promise.all([
    db.from('games').select('updated_at', { count: 'exact' }).order('updated_at', { ascending: false }).limit(1),
    db.from('news').select('updated_at', { count: 'exact' }).order('updated_at', { ascending: false }).limit(1)
  ])
  if (g.error || n.error) return null
  const top = (rows: unknown): string => ((rows as { updated_at?: string }[] | null)?.[0]?.updated_at ?? '')
  return `${g.count}:${top(g.data)}|${n.count}:${top(n.data)}`
}

async function refreshFromSupabase(): Promise<boolean> {
  const db = supabase()
  // Không có gì đổi kể từ lần trước → giữ dữ liệu đang có, khỏi tải lại toàn bộ game + tin (cả nội dung bài viết).
  const stamp = await catalogStamp()
  if (stamp && stamp === lastStamp && games.length > 0) return true
  // select('*'): không lỗi nếu database chưa có cột mới (giá) — dùng giá trị mặc định.
  const [g, n] = await Promise.all([
    db.from('games').select('*').order('sort_order', { ascending: true }).order('title', { ascending: true }),
    db.from('news').select('*').order('published_at', { ascending: false }).limit(50)
  ])
  if (g.error || n.error) {
    console.warn('[catalog] Supabase:', g.error?.message ?? n.error?.message)
    return false
  }
  games = (g.data as GameRow[]).map(toGame)
  news = (n.data as NewsRow[]).map(toNews)
  lastStamp = stamp
  return true
}

/** Đọc danh sách game người chơi đang đăng nhập sở hữu. */
async function refreshOwnership(): Promise<void> {
  const uid = await currentUserId()
  if (!uid) {
    owned = { userId: null, ids: new Set() }
    return
  }
  const { data, error } = await supabase().from('entitlements').select('game_id').eq('user_id', uid)
  if (error) {
    console.warn('[catalog] entitlements:', error.message)
    if (owned.userId !== uid) owned = { userId: uid, ids: new Set() }
    return
  }
  owned = { userId: uid, ids: new Set((data as { game_id: string }[]).map((r) => r.game_id)) }
}

async function refreshManifests(): Promise<void> {
  await Promise.all(
    games.map(async (g) => {
      try {
        latestManifests.set(g.id, await fetchManifest(await fetchLatest(g.id)))
      } catch (err) {
        // Game chưa phát hành bản nào, hoặc kho không truy cập được.
        console.warn(`[catalog] ${g.id}:`, (err as Error).message)
      }
    })
  )
}

async function refreshAll(): Promise<void> {
  await loadDiskCache()
  const ok = await refreshFromSupabase()
  await refreshOwnership()
  if (ok) await saveDiskCache().catch(() => undefined)
  await refreshManifests()
  lastRefresh = Date.now()
}

/** Đọc lại Supabase + kho file nếu dữ liệu đã cũ hơn `maxAgeMs`, hoặc người chơi vừa đổi tài khoản. */
export async function ensureFresh(maxAgeMs = 30_000): Promise<void> {
  const userChanged = owned.userId !== (await currentUserId())
  if (!userChanged && Date.now() - lastRefresh < maxAgeMs) return
  if (userChanged) lastStamp = null // người khác (ví dụ admin) thấy danh mục khác → đọc lại đầy đủ
  refreshing ??= refreshAll().finally(() => (refreshing = null))
  await refreshing
}

export function getLatestManifest(gameId: string): GameManifest | undefined {
  return latestManifests.get(gameId)
}

export function setLatestManifest(manifest: GameManifest): void {
  latestManifests.set(manifest.gameId, manifest)
}

export function isOwned(gameId: string): boolean {
  return owned.ids.has(gameId)
}

export async function getGames(): Promise<GameInfo[]> {
  await ensureFresh()
  return games.map((g) => {
    const m = latestManifests.get(g.id)
    const base = { ...g, owned: owned.ids.has(g.id) }
    return m ? { ...base, latestVersion: m.version, sizeBytes: m.totalSize } : base
  })
}

export async function getGame(gameId: string): Promise<GameInfo | undefined> {
  return (await getGames()).find((g) => g.id === gameId)
}

export async function getNews(): Promise<NewsItem[]> {
  await ensureFresh()
  return news
}

/** Người chơi bấm "Get" một game miễn phí → thêm vào Library. */
export async function claimFreeGame(gameId: string): Promise<ActionResult> {
  if (!(await currentUserId())) return { ok: false, error: 'Please sign in first.' }
  const { error } = await supabase().rpc('claim_free_game', { p_game_id: gameId })
  if (error) {
    if (/not_free/.test(error.message)) return { ok: false, error: 'This game is not free.' }
    if (/fetch|network/i.test(error.message)) return { ok: false, error: "Can't reach the server. Check your connection." }
    return { ok: false, error: error.message }
  }
  owned.ids.add(gameId)
  await saveDiskCache().catch(() => undefined)
  return { ok: true }
}
