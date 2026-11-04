import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import type { GameInfo, NewsItem } from '@shared/catalog'
import type { GameManifest } from '@shared/manifest'
import { supabase } from './auth'
import { fetchLatest, fetchManifest } from './cdn'

/**
 * Danh mục game & tin tức.
 * - Mô tả game, tin tức: bảng `games`, `news` trên Supabase (studio sửa trong dashboard).
 * - Phiên bản mới nhất, dung lượng: kho file (latest.json + manifest do publish-game tạo).
 * - Bản sao lần đọc gần nhất được lưu ở userData/catalog-cache.json để launcher vẫn hiện
 *   danh sách khi mất mạng.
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
  tags: string[]
  featured: boolean
}

interface NewsRow {
  id: string
  game_id: string | null
  title: string
  summary: string
  body_html: string
  image_url: string | null
  url: string | null
  published_at: string
}

interface CatalogCache {
  savedAt: string
  games: GameInfo[]
  news: NewsItem[]
}

const cacheFile = (): string => join(app.getPath('userData'), 'catalog-cache.json')

let games: GameInfo[] = []
let news: NewsItem[] = []
let loadedFromDisk = false
const latestManifests = new Map<string, GameManifest>()
let lastRefresh = 0
let refreshing: Promise<void> | null = null

function toGame(r: GameRow): GameInfo {
  return {
    id: r.id,
    title: r.title,
    tagline: r.tagline,
    description: r.description,
    developer: r.developer,
    accent: r.accent,
    coverUrl: r.cover_url ?? undefined,
    bannerUrl: r.banner_url ?? undefined,
    tags: r.tags ?? [],
    featured: r.featured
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

async function loadDiskCache(): Promise<void> {
  if (loadedFromDisk) return
  loadedFromDisk = true
  try {
    const cache = JSON.parse(await readFile(cacheFile(), 'utf8')) as CatalogCache
    if (games.length === 0) games = cache.games ?? []
    if (news.length === 0) news = cache.news ?? []
  } catch {
    // chưa có cache — lần chạy đầu
  }
}

async function saveDiskCache(): Promise<void> {
  const data: CatalogCache = { savedAt: new Date().toISOString(), games, news }
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(cacheFile() + '.tmp', JSON.stringify(data))
  await rename(cacheFile() + '.tmp', cacheFile())
}

async function refreshFromSupabase(): Promise<boolean> {
  const db = supabase()
  const [g, n] = await Promise.all([
    db
      .from('games')
      .select('id,title,tagline,description,developer,accent,cover_url,banner_url,tags,featured')
      .order('sort_order', { ascending: true })
      .order('title', { ascending: true }),
    db
      .from('news')
      .select('id,game_id,title,summary,body_html,image_url,url,published_at')
      .order('published_at', { ascending: false })
      .limit(50)
  ])
  if (g.error || n.error) {
    console.warn('[catalog] Supabase:', g.error?.message ?? n.error?.message)
    return false
  }
  games = (g.data as GameRow[]).map(toGame)
  news = (n.data as NewsRow[]).map(toNews)
  return true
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
  if (await refreshFromSupabase()) await saveDiskCache().catch(() => undefined)
  await refreshManifests()
  lastRefresh = Date.now()
}

/** Đọc lại Supabase + kho file nếu dữ liệu đã cũ hơn `maxAgeMs`. */
export async function ensureFresh(maxAgeMs = 30_000): Promise<void> {
  if (Date.now() - lastRefresh < maxAgeMs) return
  refreshing ??= refreshAll().finally(() => (refreshing = null))
  await refreshing
}

export function getLatestManifest(gameId: string): GameManifest | undefined {
  return latestManifests.get(gameId)
}

export function setLatestManifest(manifest: GameManifest): void {
  latestManifests.set(manifest.gameId, manifest)
}

export async function getGames(): Promise<GameInfo[]> {
  await ensureFresh()
  return games.map((g) => {
    const m = latestManifests.get(g.id)
    return m ? { ...g, latestVersion: m.version, sizeBytes: m.totalSize } : g
  })
}

export async function getGame(gameId: string): Promise<GameInfo | undefined> {
  return (await getGames()).find((g) => g.id === gameId)
}

export async function getNews(): Promise<NewsItem[]> {
  await ensureFresh()
  return news
}
