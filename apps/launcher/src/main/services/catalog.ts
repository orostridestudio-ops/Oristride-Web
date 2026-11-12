import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import type { GameInfo, NewsItem } from '@shared/catalog'
import { CATALOG_GAMES_KEY, CATALOG_NEWS_KEY, type CatalogFile, type PublicGame, type PublicNews } from '@shared/content'
import type { GameManifest } from '@shared/manifest'
import { fetchLatest, fetchManifest } from './cdn'
import { CDN_URL } from './config'
import { importOldLibrary } from './favorites'

/**
 * Danh mục game & tin tức: catalog/games.json + catalog/news.json trên CDN (CMS sinh ra mỗi lần lưu).
 * - Hỏi bằng ETag (If-None-Match): không đổi gì thì CDN trả 304, gần như không tốn băng thông.
 * - Phiên bản mới nhất, dung lượng: kho file (latest.json + manifest).
 * - Bản sao lần đọc gần nhất lưu ở userData/catalog-cache.json để launcher vẫn chạy khi mất mạng.
 */

interface CatalogCache {
  savedAt: string
  games: PublicGame[]
  news: NewsItem[]
  etags?: { games?: string; news?: string }
  /** Bản cũ (có tài khoản): game người chơi đã "Get". Chỉ đọc một lần để chuyển thành yêu thích. */
  owned?: { userId: string; gameIds: string[] }
}

const cacheFile = (): string => join(app.getPath('userData'), 'catalog-cache.json')

let games: PublicGame[] = []
let news: NewsItem[] = []
let etags: { games?: string; news?: string } = {}
let loadedFromDisk = false
const latestManifests = new Map<string, GameManifest>()
let lastRefresh = 0
/** Lỗi của lần tải danh mục gần nhất (null = tải được). */
let lastError: string | null = null
let refreshing: Promise<void> | null = null

async function loadDiskCache(): Promise<void> {
  if (loadedFromDisk) return
  loadedFromDisk = true
  // Phiên đăng nhập của bản cũ không còn dùng tới.
  void rm(join(app.getPath('userData'), 'session.bin'), { force: true }).catch(() => undefined)
  try {
    const cache = JSON.parse(await readFile(cacheFile(), 'utf8')) as CatalogCache
    if (games.length === 0) games = (cache.games ?? []).map((g) => ({ ...g, featured: g.featured ?? false, screenshots: g.screenshots ?? [], requirements: g.requirements ?? '' }))
    if (news.length === 0) news = cache.news ?? []
    // Cache của bản cũ không có etag: lần đầu tải lại đầy đủ.
    etags = cache.etags ?? {}
    await importOldLibrary(cache.owned?.gameIds ?? [])
  } catch {
    await importOldLibrary([])
  }
}

async function saveDiskCache(): Promise<void> {
  const data: CatalogCache = { savedAt: new Date().toISOString(), games, news, etags }
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(cacheFile() + '.tmp', JSON.stringify(data))
  await rename(cacheFile() + '.tmp', cacheFile())
}

/** Tải một file catalog; null = không đổi (304). Lỗi mạng / lỗi kho → ném lỗi. */
async function fetchCatalog<T>(key: string, etag: string | undefined): Promise<{ items: T[]; etag?: string } | null> {
  const res = await fetch(`${CDN_URL}/${key}`, {
    headers: etag ? { 'if-none-match': etag } : {},
    signal: AbortSignal.timeout(15_000)
  })
  if (res.status === 304) return null
  // Chưa có file (CMS chưa lưu lần nào) → danh mục trống.
  if (res.status === 404) return { items: [] }
  if (!res.ok) throw new Error(`${key}: HTTP ${res.status}`)
  const body = (await res.json()) as CatalogFile<T>
  return { items: Array.isArray(body.items) ? body.items : [], etag: res.headers.get('etag') ?? undefined }
}

async function refreshCatalog(): Promise<boolean> {
  try {
    const [g, n] = await Promise.all([
      fetchCatalog<PublicGame>(CATALOG_GAMES_KEY, games.length ? etags.games : undefined),
      fetchCatalog<PublicNews>(CATALOG_NEWS_KEY, news.length ? etags.news : undefined)
    ])
    lastError = null
    if (!g && !n) return false // không đổi gì
    if (g) {
      games = g.items
      etags.games = g.etag
    }
    if (n) {
      news = n.items
      etags.news = n.etag
    }
    return true
  } catch (err) {
    const msg = (err as Error).message
    console.warn('[catalog]', msg)
    lastError = /timeout|abort/i.test(msg) ? 'The server took too long to answer.' : "Can't reach the Orostride server."
    return false
  }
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
  if (await refreshCatalog()) await saveDiskCache().catch(() => undefined)
  await refreshManifests()
  // Lỗi mạng: coi như dữ liệu đã cũ, để vài giây sau (hoặc nút Try again) tải lại — nhưng không hỏi lại ngay
  // ở mỗi thao tác (cài, xem trang game…), vì mỗi lần hỏi lúc mất mạng phải chờ tới 15 giây.
  lastRefresh = lastError ? Date.now() - 25_000 : Date.now()
}

/** Đọc lại CDN nếu dữ liệu đã cũ hơn `maxAgeMs`. */
export async function ensureFresh(maxAgeMs = 30_000): Promise<void> {
  if (Date.now() - lastRefresh < maxAgeMs) return
  refreshing ??= refreshAll().finally(() => (refreshing = null))
  await refreshing
}

/** Tình trạng danh mục cho giao diện: error chỉ có khi lần tải gần nhất lỗi. */
export function getCatalogStatus(): { error: string | null; hasData: boolean } {
  return { error: lastError, hasData: games.length > 0 }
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
    return m ? { ...g, latestVersion: m.version, sizeBytes: m.totalSize } : { ...g }
  })
}

export async function getGame(gameId: string): Promise<GameInfo | undefined> {
  return (await getGames()).find((g) => g.id === gameId)
}

export async function getNews(): Promise<NewsItem[]> {
  await ensureFresh()
  return news
}
